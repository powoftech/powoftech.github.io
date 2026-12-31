import { sunAt } from "./astronomy"
import type { Sun } from "./astronomy"
import { darkness, skyColors } from "./palette"
import type { Appearance, SkyColors } from "./palette"
import { altitudeToY, minutesToX } from "./projection"
import { themeFrom } from "./theme"
import type { Theme } from "./theme"

export const DARK_APPEARANCE = "(prefers-color-scheme: dark)"
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

/** Everything CSS needs to draw the page at one moment. */
export interface SkyFrame {
  instant: number
  sun: Sun
  /** The sun's place in the hero, as fractions of its width and height. */
  sunX: number
  sunY: number
  darkness: number
  /** How clearly the sun shows, from 0 behind thick cloud or at night to 1 in a clear sky. */
  sunshine: number
  appearance: Appearance
  colors: SkyColors
  /** The rest of the page, colored to match. */
  theme: Theme
}

export function createFrame(
  instant: number,
  minutes: number,
  cloud: number,
  appearance: Appearance,
): SkyFrame {
  const sun = sunAt(instant)
  const dark = darkness(sun.altitude)
  const colors = skyColors(sun, cloud, appearance)
  return {
    instant,
    sun,
    sunX: minutesToX(minutes),
    sunY: altitudeToY(sun.altitude),
    darkness: dark,
    sunshine: (1 - dark) * (1 - 0.8 * cloud ** 2),
    appearance,
    colors,
    theme: themeFrom(colors.horizon, appearance),
  }
}

const opposite = (ink: string) => (ink === "#000000" ? "#ffffff" : "#000000")

/** Publishes a frame as CSS variables, and matches the browser's own toolbar to the sky. */
export function applyFrame(frame: SkyFrame): void {
  const { sunX, sunY, darkness, sunshine, colors, theme } = frame
  const { style } = document.documentElement
  style.setProperty("--sky-zenith", colors.zenith)
  style.setProperty("--sky-middle", colors.middle)
  style.setProperty("--sky-horizon", colors.horizon)
  style.setProperty("--sky-ink", colors.ink)
  style.setProperty("--sky-shade", opposite(colors.ink))
  style.setProperty("--sheet", theme.sheet)
  style.setProperty("--label", theme.label)
  style.setProperty("--label-secondary", theme.labelSecondary)
  style.setProperty("--accent", theme.accent)
  style.setProperty("--separator", theme.separator)
  style.setProperty("--fill", theme.fill)
  style.setProperty("--fill-pressed", theme.fillPressed)
  style.setProperty("--sun-x", sunX.toFixed(4))
  style.setProperty("--sun-y", sunY.toFixed(4))
  style.setProperty("--daylight", (1 - darkness).toFixed(3))
  style.setProperty("--sunshine", sunshine.toFixed(3))
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = colors.zenith
}
