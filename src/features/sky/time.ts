import type { Place } from "./place"

export const MINUTES_PER_DAY = 1440

const MINUTE = 60_000
const DAY = MINUTES_PER_DAY * MINUTE

/** The UTC instant at which the current calendar day began in a place. */
export function startOfDay(now: number, { utcOffsetMinutes }: Place): number {
  const offset = utcOffsetMinutes * MINUTE
  return Math.floor((now + offset) / DAY) * DAY - offset
}

/** Minutes since midnight in a place, including the fraction. */
export function minutesIntoDay(now: number, place: Place): number {
  return (now - startOfDay(now, place)) / MINUTE
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")

/**
 * The calendar day in a place, such as "1 Jan 2027". Put together by hand, because the browser's own
 * formatter is slow to start, and this runs while the page loads.
 */
export function formatDate(now: number, { utcOffsetMinutes }: Place): string {
  const date = new Date(now + utcOffsetMinutes * MINUTE)
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

/** Formats minutes since midnight as "2:05 PM". */
export function formatClock(minutes: number): string {
  const whole = Math.floor(minutes) % MINUTES_PER_DAY
  const minute = String(whole % 60).padStart(2, "0")
  return `${((Math.floor(whole / 60) + 11) % 12) + 1}:${minute} ${whole < MINUTES_PER_DAY / 2 ? "AM" : "PM"}`
}

/** Formats an hour of the day, from 0 to 23, as "2 PM". */
export const formatHour = (hour: number) => formatClock(hour * 60).replace(":00", "")
