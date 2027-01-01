import { hexToOklab, mixOklab, oklabToHex, readableInk } from "../../lib/color"
import type { Oklab } from "../../lib/color"
import type { Sun } from "./astronomy"

/** Pantone "A Place in Space", 2027. Hex values are the commonly published conversions. */
export const pantone = {
  aquaSplash: "#85ced1",
  cosmicSky: "#aaaac4",
  troposphere: "#76849b",
  galaxyBlue: "#2a4b7c",
  strikingPurple: "#944e87",
  virtualPink: "#c6174e",
  moonliteMauve: "#d28fb0",
  moonscape: "#725f69",
} as const

export type Appearance = "light" | "dark"

export interface SkyColors {
  /** Top of the sky. */
  zenith: string
  /** Halfway down to the horizon. */
  middle: string
  /** From the horizon down, behind the name. A flat color, so text contrast is predictable. */
  horizon: string
  /** Text on the horizon color. */
  ink: string
}

/** Sun altitude in degrees, then the zenith, middle and horizon colors at that altitude. */
type Stop = readonly [altitude: number, zenith: string, middle: string, horizon: string]

const night: Stop = [-18, "#070b18", "#13203f", pantone.galaxyBlue]
const day: Stop = [28, "#6cc0c5", pantone.aquaSplash, "#c9ecea"]

const morning: readonly Stop[] = [
  night,
  [-11, "#101a38", pantone.galaxyBlue, pantone.moonscape],
  [-5, pantone.galaxyBlue, pantone.moonscape, pantone.moonliteMauve],
  [1, pantone.troposphere, pantone.moonliteMauve, "#ecc4cf"],
  [10, pantone.aquaSplash, pantone.cosmicSky, "#e6dfe9"],
  day,
]

const evening: readonly Stop[] = [
  night,
  [-11, "#0d1430", pantone.galaxyBlue, "#5a4a80"],
  [-5, "#1d2c5c", pantone.strikingPurple, "#a83a72"],
  [1, pantone.galaxyBlue, pantone.strikingPurple, pantone.virtualPink],
  [6, pantone.troposphere, pantone.moonliteMauve, "#e8788f"],
  [13, pantone.aquaSplash, pantone.cosmicSky, "#efc4c6"],
  day,
]

type Ramp = readonly { altitude: number; colors: readonly [Oklab, Oklab, Oklab] }[]

const toRamp = (stops: readonly Stop[]): Ramp =>
  stops.map(([altitude, ...colors]) => ({
    altitude,
    colors: colors.map(hexToOklab) as unknown as [Oklab, Oklab, Oklab],
  }))

const ramps = { morning: toRamp(morning), evening: toRamp(evening) }
const overcast = hexToOklab(pantone.troposphere)

const MAX_DIM_CHROMA = 0.115
/** In dark appearance the sky deepens toward the zenith: zenith, middle, horizon. */
const DARK_DEPTH = [0.8, 0.94, 1] as const

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

function sample(ramp: Ramp, altitude: number): readonly [Oklab, Oklab, Oklab] {
  const next = ramp.findIndex((stop) => stop.altitude > altitude)
  if (next === 0) return ramp[0]!.colors
  if (next === -1) return ramp.at(-1)!.colors
  const from = ramp[next - 1]!
  const to = ramp[next]!
  const amount = (altitude - from.altitude) / (to.altitude - from.altitude)
  return from.colors.map((color, index) =>
    mixOklab(color, to.colors[index]!, amount),
  ) as unknown as [Oklab, Oklab, Oklab]
}

/**
 * Drains color toward Troposphere and dims slightly, keeping the time of day recognizable.
 * Scattered clouds barely change the sky behind them, so the effect grows with the square.
 */
function addCloud(color: Oklab, cloud: number): Oklab {
  const grey = { l: color.l * 0.9, a: overcast.a, b: overcast.b }
  return mixOklab(color, grey, cloud ** 2 * 0.75)
}

/**
 * Deepens bright skies so midday doesn't glare in a dark room. Night is left alone.
 * Pale tints gain color as they darken, and vivid ones are held back, so neither turns to mud.
 */
function dim(color: Oklab): Oklab {
  const floor = 0.34
  if (color.l <= floor) return color
  const chroma = Math.hypot(color.a, color.b) || 1e-6
  const deepened = MAX_DIM_CHROMA * Math.tanh((chroma * 2.1) / MAX_DIM_CHROMA)
  const blend = Math.min(1, (color.l - floor) / 0.15)
  const scale = 1 + (deepened / chroma - 1) * blend
  return { l: floor + (color.l - floor) * 0.36, a: color.a * scale, b: color.b * scale }
}

export function skyColors(
  { altitude, rising }: Sun,
  cloud: number,
  appearance: Appearance,
): SkyColors {
  const [zenith, middle, horizon] = sample(rising ? ramps.morning : ramps.evening, altitude).map(
    (color, index) => {
      const clouded = addCloud(color, cloud)
      if (appearance === "light") return oklabToHex(clouded)
      const deep = dim(clouded)
      return oklabToHex({ ...deep, l: deep.l * DARK_DEPTH[index]! })
    },
  ) as [string, string, string]
  return { zenith, middle, horizon, ink: readableInk(horizon) }
}

/** How dark the sky is, from 0 in daylight to 1 once the faintest stars are out. */
export const darkness = (altitude: number) => clamp01((-altitude - 4) / 12)

/**
 * The color of polluted air, and of the specks in it. They have to show against the sky, and must not
 * look like stars at night.
 */
export const dustColors = ({ ink }: SkyColors) =>
  ink === "#000000"
    ? { haze: "#c4b0a0", grit: "#57464f" }
    : { haze: pantone.moonscape, grit: "#b08f78" }

const white = hexToOklab("#ffffff")

/** Cloud colors that belong to the sky around them: sunlit edges and shaded undersides. */
export function cloudColors(
  { middle, horizon }: SkyColors,
  dark: number,
  rain: number,
  appearance: Appearance,
): { lit: string; shade: string } {
  const sunlight = (1 - dark) * (appearance === "dark" ? 0.3 : 0.85)
  const lit = mixOklab(hexToOklab(horizon), white, 0.1 + sunlight * 0.8)
  const underside = mixOklab(hexToOklab(middle), overcast, 0.45 * (1 - dark))
  const shade = { ...underside, l: underside.l * (1 - 0.3 * rain) }
  return { lit: oklabToHex(mixOklab(lit, shade, 0.35 * rain)), shade: oklabToHex(shade) }
}
