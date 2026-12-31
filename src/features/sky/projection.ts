import { MINUTES_PER_DAY } from "./time"

/**
 * Where things sit in the hero, as fractions of its width and height.
 *
 * Height follows the sine of the altitude, which turns the sun's real path into a smooth arc.
 * The sun moves left to right with the time of day, midnight to midnight. The moon and stars are
 * placed by hour angle instead, spread so that rising and setting happen at the screen's edges.
 */
export const HORIZON = 0.6
/** Height above the horizon of a body directly overhead. */
export const RISE = 0.46
/** The deepest a body sinks below the horizon line. */
const DIP = 0.05
/** Margin at each side, so the sun is never cut off around midnight. */
export const INSET = 0.06

/** Degrees of hour angle across the full width. At this value constellations keep their shape. */
export const NIGHT_SPAN = 190

export const minutesToX = (minutes: number) => INSET + (1 - 2 * INSET) * (minutes / MINUTES_PER_DAY)

export const hourAngleToX = (hourAngle: number) => 0.5 + hourAngle / NIGHT_SPAN

export function altitudeToY(altitude: number): number {
  const sine = Math.sin((altitude * Math.PI) / 180)
  if (sine >= 0) return HORIZON - RISE * sine
  // Ease toward a shallow floor, matching the slope at the horizon so the arc has no kink.
  return HORIZON + DIP * (1 - Math.exp((RISE * sine) / DIP))
}
