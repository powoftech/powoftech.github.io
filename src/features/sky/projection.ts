import type { SunTimes } from "./astronomy"
import { MINUTES_PER_DAY } from "./time"

/**
 * Where things sit in the sky, as fractions of a box whose bottom edge is the horizon.
 *
 * Height follows the sine of the altitude, which turns the sun's real path into a smooth arch.
 * The sun moves left to right with the time of day, midnight to midnight, but not evenly: the day
 * gets most of the width, and the night is squeezed into the two margins. The moon and stars are
 * placed by hour angle instead, spread so that rising and setting happen at the screen's edges.
 */

/** Height above the horizon of a body directly overhead. */
export const RISE = 0.85
/** The deepest a body sinks below the horizon. */
export const DIP = 0.045
/** Where midnight is, measured from either side, so the sun is never cut off. */
export const EDGE = 0.045
/** Where the sun rises, measured from the left, and sets, measured from the right. */
const DAWN = 0.16

/** Degrees of hour angle across the full width. At this value constellations keep their shape. */
export const NIGHT_SPAN = 190

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount

/** Corners of the line that maps minutes to places. */
const corners = ({ sunrise, sunset }: SunTimes) =>
  [
    [0, EDGE],
    [sunrise, DAWN],
    [sunset, 1 - DAWN],
    [MINUTES_PER_DAY, 1 - EDGE],
  ] as const

function follow(times: SunTimes, value: number, input: 0 | 1): number {
  const line = corners(times)
  const next = Math.max(
    1,
    line.findIndex((corner) => corner[input] >= value),
  )
  const [from, to] = [line[next - 1]!, line[next]!]
  const output = input === 0 ? 1 : 0
  const amount = (value - from[input]) / (to[input] - from[input])
  return lerp(from[output], to[output], amount)
}

export const minutesToX = (minutes: number, times: SunTimes) => follow(times, minutes, 0)

/** The minute shown at a place. Places in the outer margins count as midnight. */
export const xToMinutes = (x: number, times: SunTimes) =>
  follow(times, Math.min(1 - EDGE, Math.max(EDGE, x)), 1)

export const hourAngleToX = (hourAngle: number) => 0.5 + hourAngle / NIGHT_SPAN

export function altitudeToY(altitude: number): number {
  const sine = Math.sin((altitude * Math.PI) / 180)
  if (sine >= 0) return 1 - RISE * sine
  // Ease toward a shallow floor, matching the slope at the horizon so the path has no kink.
  return 1 + DIP * (1 - Math.exp((RISE * sine) / DIP))
}
