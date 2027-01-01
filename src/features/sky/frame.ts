import { sunAt, sunTimes } from "./astronomy"
import type { Sun } from "./astronomy"
import { darkness, dustColors, skyColors } from "./palette"
import type { Appearance, SkyColors } from "./palette"
import type { Place } from "./place"
import { altitudeToY, minutesToX } from "./projection"
import { showTabIcon } from "./tabIcon"
import { themeFrom, tintsFrom } from "./theme"
import { minutesIntoDay } from "./time"

/** A point in the sky, as fractions of its width and height. */
export interface Point {
  x: number
  y: number
}

/** Everything needed to draw the sky over one place at one moment. */
export interface SkyFrame {
  instant: number
  place: Place
  sun: Sun
  /** Where the sun is drawn. */
  point: Point
  darkness: number
  /** How clearly the sun shows, from 0 behind thick cloud or at night to 1 in a clear sky. */
  sunshine: number
  /** How clearly the stars show, from 0 by day or behind cloud to 1 on a clear night. */
  starlight: number
  appearance: Appearance
  colors: SkyColors
}

export function createFrame(
  instant: number,
  place: Place,
  cloud: number,
  appearance: Appearance,
): SkyFrame {
  const sun = sunAt(instant, place)
  const dark = darkness(sun.altitude)
  return {
    instant,
    place,
    sun,
    point: {
      x: minutesToX(minutesIntoDay(instant, place), sunTimes(instant, place)),
      y: altitudeToY(sun.altitude),
    },
    darkness: dark,
    sunshine: (1 - dark) * (1 - 0.8 * cloud ** 2),
    starlight: dark * (1 - cloud),
    appearance,
    colors: skyColors(sun, cloud, appearance),
  }
}

/** The CSS variables for anything written on a sky. They only change when day turns to night. */
export const inkVariables = ({ colors: { ink } }: SkyFrame) => ({
  "--sky-ink": ink,
  "--sky-shade": ink === "#000000" ? "#ffffff" : "#000000",
})

/** The CSS variables that color a sky and place its sun, for whichever element shows it. */
export function skyVariables(frame: SkyFrame) {
  const { point, darkness, sunshine, starlight, colors } = frame
  const darkInk = colors.ink === "#000000"
  return {
    ...inkVariables(frame),
    "--sky-zenith": colors.zenith,
    "--sky-middle": colors.middle,
    "--sky-horizon": colors.horizon,
    "--sky-haze": dustColors(colors).haze,
    // White letters would vanish on the white sun, so there they take the color of the sky.
    "--sky-ink-on-sun": darkInk ? colors.ink : colors.horizon,
    "--sun-x": point.x.toFixed(4),
    "--sun-y": point.y.toFixed(4),
    "--daylight": (1 - darkness).toFixed(3),
    "--sunshine": sunshine.toFixed(3),
    "--starlight": starlight.toFixed(3),
    // Glare around the sun would wash out white text next to it.
    "--glare": darkInk ? "1" : "0.3",
  }
}

const showInToolbar = ({ colors }: SkyFrame) => {
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = colors.zenith
}

/** Colors the whole page by a sky, and matches the browser's own toolbar and tab to it. */
export function applyFrame(frame: SkyFrame): void {
  const { colors, appearance } = frame
  const theme = themeFrom(colors.horizon, appearance)
  const tints = tintsFrom(colors, theme.sheet, appearance)
  const root = document.documentElement
  const variables = {
    ...skyVariables(frame),
    "--sheet": theme.sheet,
    "--label": theme.label,
    "--label-secondary": theme.labelSecondary,
    "--accent": theme.accent,
    "--separator": theme.separator,
    "--fill": theme.fill,
    "--fill-pressed": theme.fillPressed,
    "--tint-zenith": tints.zenith,
    "--tint-middle": tints.middle,
    "--tint-horizon": tints.horizon,
  }
  root.removeAttribute("data-passing")
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value)
  showInToolbar(frame)
  showTabIcon(frame)
}

/**
 * While time is running, only the sky and what the browser draws around the page keep up with it. To
 * color the whole page again for every frame is too much for a phone, and the tab would load every
 * single icon. They follow once time has got there.
 */
export function passFrame(frame: SkyFrame): void {
  document.documentElement.setAttribute("data-passing", "")
  document.body.style.setProperty("--surround", frame.colors.zenith)
  showInToolbar(frame)
}
