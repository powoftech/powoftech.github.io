import { profile } from "../../content/profile"
import type { Place } from "./place"
import { HOUR } from "./time"
import type { Conditions, Forecast } from "./weather"

/** Places and weather for tests. */

export const home: Place = profile.location
export const berlin: Place = {
  city: "Berlin",
  latitude: 52.5,
  longitude: 13.4,
  utcOffsetMinutes: 60,
}
export const newYork: Place = {
  city: "New York",
  latitude: 40.8,
  longitude: -74,
  utcOffsetMinutes: -300,
}
export const sydney: Place = {
  city: "Sydney",
  latitude: -33.9,
  longitude: 151.2,
  utcOffsetMinutes: 660,
}
export const tromso: Place = {
  city: "Tromsø",
  latitude: 69.6,
  longitude: 18.9,
  utcOffsetMinutes: 60,
}

/** The instant at a time of day in a place, given in minutes since midnight or as "17:40". */
export function instantAt(date: string, time: number | string, place: Place = home): number {
  const [hours = 0, minutes = 0] =
    typeof time === "string" ? time.split(":").map(Number) : [0, time]
  return Date.parse(`${date}T00:00Z`) + (hours * 60 + minutes - place.utcOffsetMinutes) * 60_000
}

export const conditions = (overrides: Partial<Conditions> = {}): Conditions => ({
  cloud: 0.4,
  rain: 0,
  snow: false,
  description: "partly cloudy",
  temperature: 30,
  chance: 10,
  wind: 6,
  windFrom: 90,
  humidity: 60,
  uv: 0,
  air: { us: 42, european: 25 },
  ...overrides,
})

/**
 * Weather around New Year's Day that is always the same, except for what `at` says about an hour. That
 * day begins with hour 0, and the one before with −24.
 */
export const forecast = (
  overrides: Partial<Conditions> = {},
  at: (hour: number) => Partial<Conditions> = () => ({}),
  place: Place = home,
): Forecast => ({
  utcOffsetMinutes: place.utcOffsetMinutes,
  current: conditions(overrides),
  start: instantAt("2027-01-01", 0, place) - 24 * HOUR,
  hourly: Array.from({ length: 72 }, (_, index) => conditions({ ...overrides, ...at(index - 24) })),
})
