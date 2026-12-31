import { getMoonIllumination, getMoonPosition, getPosition, getTimes } from "suncalc"

import { profile } from "../../content/profile"
import { minutesIntoDay } from "./time"

const { latitude, longitude, utcOffsetMinutes } = profile.location
const RADIANS = Math.PI / 180

export interface Sun {
  /** Degrees above the horizon; negative at night. */
  altitude: number
  /** True from solar midnight to solar noon. */
  rising: boolean
}

/** In minutes since the city's midnight. */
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

export function sunAt(instant: number): Sun {
  const altitudeAt = (time: number) => getPosition(new Date(time), latitude, longitude).altitude
  const altitude = altitudeAt(instant)
  return { altitude, rising: altitudeAt(instant + 60_000) > altitude }
}

export function sunTimes(instant: number): SunTimes {
  const times = getTimes(new Date(instant), latitude, longitude, 0, utcOffsetMinutes)
  // The sun rises and sets every day this close to the equator, so neither can be null.
  return {
    sunrise: minutesIntoDay(times.sunrise!.getTime()),
    sunset: minutesIntoDay(times.sunset!.getTime()),
  }
}

export function moonAt(instant: number): Moon {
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
export function siderealTime(instant: number): number {
  const daysSinceJ2000 = instant / 86_400_000 - 10_957.5
  const degrees = 280.46061837 + 360.98564736629 * daysSinceJ2000 + longitude
  return ((degrees % 360) + 360) % 360
}
