import { sunAt, sunTimes } from "./astronomy"
import type { Sun, SunTimes } from "./astronomy"
import { darkness, skyColors } from "./palette"
import type { Appearance, SkyColors } from "./palette"
import { altitudeToY, minutesToX } from "./projection"
import { themeFrom } from "./theme"
import type { Theme } from "./theme"
import { minutesIntoDay } from "./time"

export const DARK_APPEARANCE = "(prefers-color-scheme: dark)"
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

/** A place in the sky, as fractions of its width and height. */
export interface Place {
  x: number
  y: number
}

/** Everything CSS needs to draw the page at one moment. */
export interface SkyFrame {
  instant: number
  times: SunTimes
  sun: Sun
  place: Place
  darkness: number
  /** How clearly the sun shows, from 0 behind thick cloud or at night to 1 in a clear sky. */
  sunshine: number
  appearance: Appearance
  colors: SkyColors
  /** The rest of the page, colored to match. */
  theme: Theme
}

/** Where the sun is at one moment of the city's day. */
export const sunPlace = (instant: number, times: SunTimes, sun = sunAt(instant)): Place => ({
  x: minutesToX(minutesIntoDay(instant), times),
  y: altitudeToY(sun.altitude),
})

export function createFrame(instant: number, cloud: number, appearance: Appearance): SkyFrame {
  const sun = sunAt(instant)
  const times = sunTimes(instant)
  const dark = darkness(sun.altitude)
  const colors = skyColors(sun, cloud, appearance)
  return {
    instant,
    times,
    sun,
    place: sunPlace(instant, times, sun),
    darkness: dark,
    sunshine: (1 - dark) * (1 - 0.8 * cloud ** 2),
    appearance,
    colors,
    theme: themeFrom(colors.horizon, appearance),
  }
}

/** Publishes a frame as CSS variables, and matches the browser's own toolbar to the sky. */
export function applyFrame(frame: SkyFrame): void {
  const { place, darkness, sunshine, colors, theme } = frame
  const { style } = document.documentElement
  const darkInk = colors.ink === "#000000"
  style.setProperty("--sky-zenith", colors.zenith)
  style.setProperty("--sky-middle", colors.middle)
  style.setProperty("--sky-horizon", colors.horizon)
  style.setProperty("--sky-ink", colors.ink)
  style.setProperty("--sky-shade", darkInk ? "#ffffff" : "#000000")
  // White letters would vanish on the white sun, so there they take the color of the sky.
  style.setProperty("--sky-ink-on-sun", darkInk ? colors.ink : colors.horizon)
  style.setProperty("--sheet", theme.sheet)
  style.setProperty("--label", theme.label)
  style.setProperty("--label-secondary", theme.labelSecondary)
  style.setProperty("--accent", theme.accent)
  style.setProperty("--separator", theme.separator)
  style.setProperty("--fill", theme.fill)
  style.setProperty("--fill-pressed", theme.fillPressed)
  style.setProperty("--sun-x", place.x.toFixed(4))
  style.setProperty("--sun-y", place.y.toFixed(4))
  style.setProperty("--daylight", (1 - darkness).toFixed(3))
  style.setProperty("--sunshine", sunshine.toFixed(3))
  // Glare around the sun would wash out white text next to it.
  style.setProperty("--glare", darkInk ? "1" : "0.3")
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = colors.zenith
}
