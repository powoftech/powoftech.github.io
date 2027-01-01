import { loadJson } from "../../lib/loadJson"
import { days, HOURS, hoursSince, startOfHours } from "./openMeteo"
import type { Coordinates } from "./place"
import { HOUR } from "./time"
import type { Forecast } from "./weather"

/** How polluted the air is, on both scales. Higher is worse. */
export interface Air {
  /** From 0 to 500. */
  us: number
  /** From 0 to 100, and above for the worst. */
  european: number
}

/** One entry per hour from yesterday to tomorrow, plus the latest. An hour can be unknown. */
export interface AirForecast {
  current: Air | null
  /** When the first hour begins. */
  start: number
  hourly: readonly (Air | null)[]
}

const LIFETIME = 15 * 60_000

const airUrl = ({ latitude, longitude }: Coordinates) =>
  `https://air-quality-api.open-meteo.com/v1/air-quality?${new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "us_aqi,european_aqi",
    hourly: "us_aqi,european_aqi",
    ...days,
  })}`

const toAir = (us: unknown, european: unknown): Air | null =>
  typeof us === "number" && typeof european === "number" ? { us, european } : null

/** Reads an Open-Meteo response. Throws if it is something else. */
export function parseAir(response: unknown): AirForecast {
  const { current, hourly } = response as {
    current: Record<string, unknown>
    hourly: Record<"us_aqi" | "european_aqi", unknown[]>
  }
  return {
    current: toAir(current.us_aqi, current.european_aqi),
    start: startOfHours(response),
    hourly: Array.from({ length: HOURS }, (_, hour) =>
      toAir(hourly.us_aqi[hour], hourly.european_aqi[hour]),
    ),
  }
}

export const loadAir = (place: Coordinates, now?: number) =>
  loadJson({ url: airUrl(place), lifetime: LIFETIME, parse: parseAir }, now)

/** Puts the air into the weather. Around midnight, one of them can begin a day before the other. */
export const withAir = (weather: Forecast, { current, start, hourly }: AirForecast): Forecast => ({
  ...weather,
  current: { ...weather.current, air: current },
  hourly: weather.hourly.map((conditions, hour) => ({
    ...conditions,
    air: hourly[hoursSince(start, weather.start + hour * HOUR)] ?? null,
  })),
})
