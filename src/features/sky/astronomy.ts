import { getMoonIllumination, getMoonPosition, getPosition, getTimes } from "suncalc"

import type { Coordinates, Place } from "./place"
import { minutesIntoDay } from "./time"

const RADIANS = Math.PI / 180

export interface Sun {
  /** Degrees above the horizon; negative at night. */
  altitude: number
  /** True from solar midnight to solar noon. */
  rising: boolean
}

/** In minutes since midnight. */
export interface SunTimes {
  sunrise: number
  sunset: number
}

export interface Moon {
  altitude: number
  /** Degrees from the meridian: negative in the east, positive in the west. */
  hourAngle: number
  /** Lit share of the disc, from 0 to 1. */
  fraction: number
  /** Direction of the lit edge in degrees, counterclockwise from straight up. */
  litEdge: number
}

export function sunAt(instant: number, { latitude, longitude }: Coordinates): Sun {
  const altitudeAt = (time: number) => getPosition(new Date(time), latitude, longitude).altitude
  const altitude = altitudeAt(instant)
  return { altitude, rising: altitudeAt(instant + 60_000) > altitude }
}

/**
 * Null where the day has no sunrise followed by a sunset: near the poles the sun can stay up or
 * down for weeks, and just before that it sets after midnight.
 */
export function sunTimes(instant: number, place: Place): SunTimes | null {
  const { latitude, longitude, utcOffsetMinutes } = place
  const times = getTimes(new Date(instant), latitude, longitude, 0, utcOffsetMinutes)
  if (!times.sunrise || !times.sunset) return null
  const sunrise = minutesIntoDay(times.sunrise.getTime(), place)
  const sunset = minutesIntoDay(times.sunset.getTime(), place)
  return sunrise < sunset ? { sunrise, sunset } : null
}

export function moonAt(instant: number, { latitude, longitude }: Coordinates): Moon {
  const date = new Date(instant)
  const { altitude, azimuth, parallacticAngle } = getMoonPosition(date, latitude, longitude)
  const { fraction, angle } = getMoonIllumination(date)
  const fromSouth = (azimuth - 180) * RADIANS
  const hourAngle = Math.atan2(
    Math.sin(fromSouth),
    Math.cos(fromSouth) * Math.sin(latitude * RADIANS) +
      Math.tan(altitude * RADIANS) * Math.cos(latitude * RADIANS),
  )
  return {
    altitude,
    hourAngle: hourAngle / RADIANS,
    fraction,
    litEdge: angle - parallacticAngle,
  }
}

/** Local sidereal time in degrees: the right ascension currently on the meridian. */
export function siderealTime(instant: number, { longitude }: Coordinates): number {
  const daysSinceJ2000 = instant / 86_400_000 - 10_957.5
  const degrees = 280.46061837 + 360.98564736629 * daysSinceJ2000 + longitude
  return ((degrees % 360) + 360) % 360
}
