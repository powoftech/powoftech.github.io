import type { SunTimes } from "./astronomy"
import { MINUTES_PER_DAY } from "./time"

/**
 * Where things sit in a sky, as fractions of a box whose bottom edge is the horizon.
 *
 * Height follows the sine of the altitude, which turns the sun's real path into a smooth arch.
 * The sun moves left to right with the time of day, midnight to midnight, but not evenly: the day
 * gets most of the width, and the night is squeezed into the two margins. The moon and stars are
 * placed by hour angle instead, spread so that rising and setting happen at the edges.
 */

/** Height above the horizon of a body directly overhead. */
export const RISE = 0.85
/** The deepest a body sinks below the horizon. */
const DIP = 0.045
/** Where midnight is, measured from either side. */
const EDGE = 0.045
/** Where the sun rises, measured from the left, and sets, measured from the right. */
const DAWN = 0.16

/** Degrees of hour angle across the full width. At this value constellations keep their shape. */
export const NIGHT_SPAN = 190

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount

/** Where the sun is at a time of day. Time passes evenly on days without a sunrise or sunset. */
export function minutesToX(minutes: number, times: SunTimes | null): number {
  if (!times) return lerp(EDGE, 1 - EDGE, minutes / MINUTES_PER_DAY)
  const { sunrise, sunset } = times
  if (minutes < sunrise) return lerp(EDGE, DAWN, minutes / sunrise)
  if (minutes < sunset) return lerp(DAWN, 1 - DAWN, (minutes - sunrise) / (sunset - sunrise))
  return lerp(1 - DAWN, 1 - EDGE, (minutes - sunset) / (MINUTES_PER_DAY - sunset))
}

export const hourAngleToX = (hourAngle: number) => 0.5 + hourAngle / NIGHT_SPAN

export function altitudeToY(altitude: number): number {
  const sine = Math.sin((altitude * Math.PI) / 180)
  if (sine >= 0) return 1 - RISE * sine
  // Ease toward a shallow floor, matching the slope at the horizon so the path has no kink.
  return 1 + DIP * (1 - Math.exp((RISE * sine) / DIP))
}

/** Hours in the line of a day's weather. */
const HOURS = 24
/** Where the line starts and ends, measured from either side. */
const LINE_EDGE = 0.07

/** Where an hour is on the line of the day, from 0 to 23. */
export const hourToX = (hour: number) => lerp(LINE_EDGE, 1 - LINE_EDGE, hour / (HOURS - 1))

/** The hour nearest to a place. */
export function xToHour(x: number): number {
  const hour = Math.round(((x - LINE_EDGE) / (1 - 2 * LINE_EDGE)) * (HOURS - 1))
  return Math.min(HOURS - 1, Math.max(0, hour))
}
