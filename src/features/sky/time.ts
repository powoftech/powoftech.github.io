import type { Place } from "./place"

export const MINUTES_PER_DAY = 1440

/** In milliseconds. */
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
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

/** How many days a moment is away from today in a place: -1 for yesterday, 1 for tomorrow. */
export const daysFrom = (now: number, moment: number, place: Place): number =>
  (startOfDay(moment, place) - startOfDay(now, place)) / DAY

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

/** The same without the minutes of a full hour, such as "2 PM", but "7:30 PM". */
export const formatHour = (minutes: number) => formatClock(minutes).replace(":00", "")
