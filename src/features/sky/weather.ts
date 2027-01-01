import { loadJson } from "../../lib/loadJson"
import type { Air } from "./air"
import { days, HOURS, hoursSince, startOfHours } from "./openMeteo"
import type { Coordinates } from "./place"
import { HOUR } from "./time"

export interface Conditions {
  /** Cloud cover from 0 to 1. */
  cloud: number
  /** How hard it is raining or snowing, from 0 to 1. */
  rain: number
  /** Whether anything that falls is, or would be, snow. */
  snow: boolean
  /** Such as "partly cloudy". */
  description: string
  /** In degrees Celsius. */
  temperature: number
  /** Chance of rain or snow, in percent. */
  chance: number
  /** In kilometers an hour. */
  wind: number
  /** Where the wind comes from, in degrees clockwise from north. */
  windFrom: number
  /** Relative, in percent. */
  humidity: number
  /** The UV index. Null if the service has none. */
  uv: number | null
  /** Comes from another service, so it is null until that has answered. See `withAir`. */
  air: Air | null
}

/**
 * The weather in one place from yesterday to tomorrow: one entry per hour, plus the latest
 * observation.
 */
export interface Forecast {
  utcOffsetMinutes: number
  current: Conditions
  /** When the first hour begins. */
  start: number
  hourly: readonly Conditions[]
}

const LIFETIME = 15 * 60_000
/** Rainfall, in millimeters an hour, that counts as a full downpour. */
const DOWNPOUR = 8
/** Below this, in degrees Celsius, expect snow rather than rain. */
const SNOW_LINE = 1

const observed = [
  "cloud_cover",
  "precipitation",
  "weather_code",
  "temperature_2m",
  "wind_speed_10m",
  "wind_direction_10m",
  "relative_humidity_2m",
] as const
const expected = [...observed, "precipitation_probability"] as const

type Reading = Record<(typeof expected)[number] | "uv_index", unknown>

const weatherUrl = ({ latitude, longitude }: Coordinates) =>
  `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [...observed, "uv_index"].join(),
    hourly: [...expected, "uv_index"].join(),
    ...days,
  })}`

const isSnow = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86

/** Turns a WMO weather code into words, falling back to cloud cover for dry weather. */
export function describeWeather(code: number, cloud: number): string {
  if (code >= 95) return "stormy"
  if (code === 75 || code === 86) return "snowing hard"
  if (isSnow(code)) return "snowing"
  if (code === 65 || code === 67 || code === 82) return "raining hard"
  if ((code >= 61 && code <= 67) || code === 80 || code === 81) return "raining"
  if (code >= 51 && code <= 57) return "drizzling"
  if (code === 45 || code === 48) return "foggy"
  if (cloud >= 0.85) return "overcast"
  if (cloud >= 0.6) return "cloudy"
  if (cloud >= 0.25) return "partly cloudy"
  return "clear"
}

function toConditions(reading: Reading, hourlyRate = 1): Conditions {
  const number = (name: keyof Reading) => {
    const value = reading[name]
    if (typeof value !== "number") throw new TypeError(`Unexpected ${name} in weather response`)
    return value
  }
  const code = number("weather_code")
  const cloud = Math.min(1, Math.max(0, number("cloud_cover") / 100))
  const precipitation = number("precipitation") * hourlyRate
  const temperature = number("temperature_2m")
  const wet = precipitation > 0 || code >= 51
  return {
    cloud,
    // Light rain still needs to be visible, so any rain starts at a quarter strength.
    rain: wet ? Math.min(1, 0.25 + precipitation / DOWNPOUR) : 0,
    snow: isSnow(code) || (code < 51 && temperature <= SNOW_LINE),
    description: describeWeather(code, cloud),
    temperature,
    chance: number("precipitation_probability"),
    wind: number("wind_speed_10m"),
    windFrom: number("wind_direction_10m"),
    humidity: number("relative_humidity_2m"),
    // The page can do without this one, and keeps the rest of the weather.
    uv: typeof reading.uv_index === "number" ? reading.uv_index : null,
    air: null,
  }
}

/** Reads an Open-Meteo response. Throws if anything is missing or malformed. */
export function parseWeather(response: unknown): Forecast {
  const { current, hourly, utc_offset_seconds } = response as {
    current: Omit<Reading, "precipitation_probability"> & { time: string; interval: number }
    hourly: Record<(typeof expected)[number], unknown[]> & { time: string[]; uv_index?: unknown[] }
    utc_offset_seconds: number
  }
  const readingAt = (hour: number) =>
    Object.fromEntries(
      [...expected, "uv_index" as const].map((name) => [name, hourly[name]?.[hour]]),
    ) as Reading
  const thisHour = hourly.time.indexOf(`${current.time.slice(0, 13)}:00`)
  const { precipitation_probability } = readingAt(thisHour)
  return {
    utcOffsetMinutes: utc_offset_seconds / 60,
    // The latest observation covers less than an hour, so its rain is scaled to match.
    current: toConditions({ ...current, precipitation_probability }, 3600 / current.interval),
    start: startOfHours(response),
    hourly: Array.from({ length: HOURS }, (_, hour) => toConditions(readingAt(hour))),
  }
}

/** The hour that a moment falls into, or the nearest one that is known. */
export function hourAt({ start, hourly }: Forecast, moment: number): Conditions {
  return hourly[Math.min(hourly.length - 1, Math.max(0, hoursSince(start, moment)))]!
}

/** The hours of the day that begins at a midnight. Empty for a day that isn't known. */
export function dayFrom({ start, hourly }: Forecast, midnight: number): readonly Conditions[] {
  const first = hoursSince(start, midnight)
  return first < 0 || first + 24 > hourly.length ? [] : hourly.slice(first, first + 24)
}

/**
 * What the sky looks like at a moment. Clouds and rain change gradually from one hour to the next,
 * and from now to the hours around it.
 */
export function weatherAt(forecast: Forecast, moment: number, now: number): Conditions {
  const { current, start } = forecast
  let from = start + hoursSince(start, moment) * HOUR
  let to = from + HOUR
  let [before, after] = [hourAt(forecast, from), hourAt(forecast, to)]
  if (now >= from && now < to) {
    if (now <= moment) [from, before] = [now, current]
    else [to, after] = [now, current]
  }
  const progress = (moment - from) / (to - from)
  const between = (name: "cloud" | "rain") => before[name] + (after[name] - before[name]) * progress
  return { ...before, cloud: between("cloud"), rain: between("rain") }
}

/** The first and the last hour that all of these know about. */
export const rangeOf = (forecasts: readonly Forecast[]): readonly [first: number, last: number] => [
  Math.max(...forecasts.map(({ start }) => start)),
  Math.min(...forecasts.map(({ start, hourly }) => start + (hourly.length - 1) * HOUR)),
]

export const loadWeather = (place: Coordinates, now?: number) =>
  loadJson({ url: weatherUrl(place), lifetime: LIFETIME, parse: parseWeather }, now)
