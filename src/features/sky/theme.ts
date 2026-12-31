import { contrast, hexToOklab, oklabToHex } from "../../lib/color"
import type { Oklab } from "../../lib/color"
import type { Appearance, SkyColors } from "./palette"

/** Every color outside the sky itself. Each one is published under the same name in tokens.css. */
export interface Theme {
  /** The page below the sky. */
  sheet: string
  label: string
  labelSecondary: string
  /** Icons, links and focus rings. */
  accent: string
  separator: string
  /** Behind a control, or a row being pointed at. */
  fill: string
  /** A pressed fill, or a control resting on a filled row. */
  fillPressed: string
}

/** The sky from its top to the horizon, in colors that can be read on the page. */
export interface Tints {
  zenith: string
  middle: string
  horizon: string
}

/** An OKLab lightness, and how much color it carries under a vivid sky. */
type Tone = readonly [lightness: number, chroma: number]

interface Recipe {
  tones: Record<Exclude<keyof Theme, "accent">, Tone>
  /** Contrast against the sheet. High enough for the accent to stay readable on either fill. */
  accentContrast: number
  accentChroma: number
}

const recipes: Record<Appearance, Recipe> = {
  light: {
    tones: {
      sheet: [0.982, 0.011],
      label: [0.22, 0.022],
      labelSecondary: [0.42, 0.028],
      separator: [0.895, 0.024],
      fill: [0.942, 0.034],
      fillPressed: [0.9, 0.056],
    },
    accentContrast: 6.4,
    accentChroma: 0.18,
  },
  dark: {
    tones: {
      sheet: [0.215, 0.02],
      label: [0.97, 0.008],
      labelSecondary: [0.76, 0.022],
      separator: [0.345, 0.026],
      fill: [0.29, 0.036],
      fillPressed: [0.35, 0.05],
    },
    accentContrast: 8.4,
    accentChroma: 0.13,
  },
}

/** A color's direction away from grey, and how far it goes. */
function hueOf({ a, b }: Oklab) {
  const chroma = Math.hypot(a, b) || 1e-6
  return { a: a / chroma, b: b / chroma, chroma }
}

/**
 * How much color a sky passes on, from 0 to 1. Pale skies gain color and vivid ones level off. Grey,
 * overcast skies stay close to grey, which also hides the jump in hue when the sky passes through
 * grey on its way from pink to blue.
 */
const vividnessOf = (chroma: number, { accentChroma }: Recipe) =>
  Math.tanh((chroma * 2.4) / accentChroma)

/** The hue of a sky color, as light or dark as it takes to be readable on the sheet. */
function readableOn(sheet: string, color: Oklab, appearance: Appearance): string {
  const recipe = recipes[appearance]
  const { a, b, chroma } = hueOf(color)
  const amount = recipe.accentChroma * vividnessOf(chroma, recipe)
  const colorAt = (l: number) => oklabToHex({ l, a: a * amount, b: b * amount })

  // Halves the range until the lightness sits just past the contrast it needs.
  let [tooClose, farEnough] = appearance === "light" ? [1, 0] : [0, 1]
  for (let step = 0; step < 10; step++) {
    const middle = (tooClose + farEnough) / 2
    if (contrast(colorAt(middle), sheet) >= recipe.accentContrast) farEnough = middle
    else tooClose = middle
  }
  return colorAt(farEnough)
}

/**
 * Colors the rest of the page by the sky. Only the sky's hue is used, and how vivid it is: over a day
 * its brightness swings from nearly white to nearly black, while a page has to stay readable.
 */
export function themeFrom(sky: string, appearance: Appearance): Theme {
  const recipe = recipes[appearance]
  const color = hexToOklab(sky)
  const { a, b, chroma } = hueOf(color)
  const tint = Math.min(1, vividnessOf(chroma, recipe) * 2)
  const tone = (name: keyof Recipe["tones"]) => {
    const [l, amount] = recipe.tones[name]
    return oklabToHex({ l, a: a * amount * tint, b: b * amount * tint })
  }

  const sheet = tone("sheet")
  return {
    sheet,
    label: tone("label"),
    labelSecondary: tone("labelSecondary"),
    accent: readableOn(sheet, color, appearance),
    separator: tone("separator"),
    fill: tone("fill"),
    fillPressed: tone("fillPressed"),
  }
}

export function tintsFrom(
  { zenith, middle, horizon }: Pick<SkyColors, "zenith" | "middle" | "horizon">,
  sheet: string,
  appearance: Appearance,
): Tints {
  const readable = (sky: string) => readableOn(sheet, hexToOklab(sky), appearance)
  return { zenith: readable(zenith), middle: readable(middle), horizon: readable(horizon) }
}
