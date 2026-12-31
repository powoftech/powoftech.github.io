import { loadJson } from "../../lib/loadJson"
import type { Coordinates } from "./place"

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
}

/** Today's weather in one place: one entry per hour, plus the latest observation. */
export interface DayWeather {
  utcOffsetMinutes: number
  current: Conditions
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
const forecast = [...observed, "precipitation_probability"] as const

type Reading = Record<(typeof forecast)[number], unknown>

const weatherUrl = ({ latitude, longitude }: Coordinates) =>
  `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: observed.join(),
    hourly: forecast.join(),
    timezone: "auto",
    forecast_days: "1",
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
  }
}

/** Reads an Open-Meteo response. Throws if anything is missing or malformed. */
export function parseWeather(response: unknown): DayWeather {
  const { current, hourly, utc_offset_seconds } = response as {
    current: Omit<Reading, "precipitation_probability"> & { time: string; interval: number }
    hourly: Record<keyof Reading, unknown[]>
    utc_offset_seconds: number
  }
  const readingAt = (hour: number) =>
    Object.fromEntries(forecast.map((name) => [name, hourly[name][hour]])) as Reading
  const { precipitation_probability } = readingAt(Number(current.time.slice(11, 13)))
  return {
    utcOffsetMinutes: utc_offset_seconds / 60,
    // The latest observation covers less than an hour, so its rain is scaled to match.
    current: toConditions({ ...current, precipitation_probability }, 3600 / current.interval),
    hourly: Array.from({ length: 24 }, (_, hour) => toConditions(readingAt(hour))),
  }
}

export const loadWeather = (place: Coordinates, now?: number) =>
  loadJson({ url: weatherUrl(place), lifetime: LIFETIME, parse: parseWeather }, now)
