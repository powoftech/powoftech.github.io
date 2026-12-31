import { profile } from "../../content/profile"
import { MINUTES_PER_DAY } from "./time"

/**
 * Minutes that the city's clock is ahead of the visitor's; negative when it is behind.
 * The browser knows its own time zone, daylight saving included. Nothing is asked or sent.
 */
export const minutesAhead = (instant: number) =>
  profile.location.utcOffsetMinutes + new Date(instant).getTimezoneOffset()

/** The time of day on the visitor's clock when the city's shows `minutes`. */
export const visitorMinutes = (minutes: number, ahead: number) =>
  (((minutes - ahead) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
