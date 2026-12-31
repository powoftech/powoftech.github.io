import { profile } from "../../content/profile"

export interface Conditions {
  /** Cloud cover from 0 to 1. */
  cloud: number
  /** Rain intensity from 0 to 1. */
  rain: number
  /** Completes "It's 2:05 PM and …". Null when the weather is unknown. */
  description: string | null
}

/** Today's weather: one entry per hour, plus the latest observation. */
export interface DayWeather {
  current: Conditions
  hourly: readonly Conditions[]
}

export const clearSky: Conditions = { cloud: 0, rain: 0, description: null }

const CACHE_KEY = "powoftech:weather"
const CACHE_LIFETIME = 15 * 60_000
const TIMEOUT = 4000
/** Rainfall, in millimetres an hour, that counts as a full downpour. */
const DOWNPOUR = 8

const fields = "cloud_cover,precipitation,weather_code"
const { latitude, longitude, timeZone } = profile.location
const endpoint = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
  latitude: String(latitude),
  longitude: String(longitude),
  current: fields,
  hourly: fields,
  timezone: timeZone,
  forecast_days: "1",
})}`

/** Turns a WMO weather code into words, falling back to cloud cover for dry weather. */
export function describeWeather(code: number, cloud: number): string {
  if (code >= 95) return "stormy"
  if (code === 65 || code === 67 || code === 82) return "raining hard"
  if ((code >= 61 && code <= 67) || code === 80 || code === 81) return "raining"
  if (code >= 51 && code <= 57) return "drizzling"
  if (code === 45 || code === 48) return "foggy"
  if (cloud >= 0.85) return "overcast"
  if (cloud >= 0.6) return "cloudy"
  if (cloud >= 0.25) return "partly cloudy"
  return "clear"
}

function toConditions(cover: unknown, precipitation: unknown, code: unknown): Conditions {
  if (![cover, precipitation, code].every((value) => Number.isFinite(value))) {
    throw new TypeError("Unexpected weather response")
  }
  const cloud = Math.min(1, Math.max(0, (cover as number) / 100))
  const falling = (precipitation as number) > 0 || ((code as number) >= 51 && (code as number) < 70)
  return {
    cloud,
    // Light rain still needs to be visible, so any rain starts at a quarter strength.
    rain: falling ? Math.min(1, 0.25 + (precipitation as number) / DOWNPOUR) : 0,
    description: describeWeather(code as number, cloud),
  }
}

/** The latest observation covers a shorter interval than an hour, so scale its rain to match. */
function hourlyRate(precipitation: unknown, intervalSeconds: unknown): number {
  return (precipitation as number) * (3600 / (intervalSeconds as number))
}

/** Validates an Open-Meteo response. Throws if anything is missing or malformed. */
export function parseWeather(response: unknown): DayWeather {
  const { current, hourly } = response as {
    current: Record<string, unknown>
    hourly: Record<string, unknown[]>
  }
  const { cloud_cover: cover, precipitation, weather_code: code } = hourly
  if (cover?.length !== 24 || precipitation?.length !== 24 || code?.length !== 24) {
    throw new TypeError("Unexpected weather response")
  }
  return {
    current: toConditions(
      current.cloud_cover,
      hourlyRate(current.precipitation, current.interval),
      current.weather_code,
    ),
    hourly: cover.map((value, hour) => toConditions(value, precipitation[hour], code[hour])),
  }
}

function readCache(now: number): DayWeather | null {
  try {
    const { savedAt, response } = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? "null")
    return now - savedAt < CACHE_LIFETIME ? parseWeather(response) : null
  } catch {
    return null
  }
}

/** Resolves to null whenever the weather can't be had. The sky then shows as clear. */
export async function loadWeather(now: number = Date.now()): Promise<DayWeather | null> {
  const cached = readCache(now)
  if (cached) return cached

  try {
    const result = await fetch(endpoint, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(TIMEOUT),
    })
    if (!result.ok) return null
    const response: unknown = await result.json()
    const weather = parseWeather(response)
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: now, response }))
    } catch {
      // Without storage the next visit simply asks again.
    }
    return weather
  } catch {
    return null
  }
}

/** Conditions at a time of day, blending cloud and rain between neighbouring hours. */
export function weatherAt(weather: DayWeather | null, minutes: number): Conditions {
  if (!weather) return clearSky
  const hour = Math.min(23, Math.floor(minutes / 60))
  const from = weather.hourly[hour]!
  const to = weather.hourly[Math.min(23, hour + 1)]!
  const progress = minutes / 60 - hour
  return {
    cloud: from.cloud + (to.cloud - from.cloud) * progress,
    rain: from.rain + (to.rain - from.rain) * progress,
    description: (progress < 0.5 ? from : to).description,
  }
}
