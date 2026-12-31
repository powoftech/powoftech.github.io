import { profile } from "../../content/profile"

export const MINUTES_PER_DAY = 1440

const MINUTE = 60_000
const DAY = MINUTES_PER_DAY * MINUTE
const offset = profile.location.utcOffsetMinutes * MINUTE

/** The UTC instant at which the city's current calendar day began. */
export function startOfDay(now: number): number {
  return Math.floor((now + offset) / DAY) * DAY - offset
}

/** Minutes since local midnight in the city, including the fraction. */
export function minutesIntoDay(now: number): number {
  return (now - startOfDay(now)) / MINUTE
}

/** The instant at a given number of minutes into the city's current day. */
export function instantAt(now: number, minutes: number): number {
  return startOfDay(now) + minutes * MINUTE
}

/** Formats minutes since midnight as "2:05 PM". */
export function formatClock(minutes: number): string {
  const whole = Math.floor(minutes) % MINUTES_PER_DAY
  const hour = Math.floor(whole / 60)
  const minute = String(whole % 60).padStart(2, "0")
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`
}
