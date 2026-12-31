import { contrast, hexToOklab, oklabToHex } from "../../lib/color"
import type { Appearance } from "./palette"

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

/**
 * Colors the rest of the page by the sky. Only the sky's hue is used, and how vivid it is: over a day
 * its brightness swings from nearly white to nearly black, while a page has to stay readable.
 */
export function themeFrom(sky: string, appearance: Appearance): Theme {
  const { tones, accentContrast, accentChroma } = recipes[appearance]
  const { a, b } = hexToOklab(sky)
  const chroma = Math.hypot(a, b) || 1e-6
  const paint = ([lightness, amount]: Tone) =>
    oklabToHex({ l: lightness, a: (a / chroma) * amount, b: (b / chroma) * amount })

  // Pale skies gain color and vivid ones level off. Grey, overcast skies stay close to grey, which
  // also hides the jump in hue when the sky passes through grey on its way from pink to blue.
  const vividness = Math.tanh((chroma * 2.4) / accentChroma)
  const tint = Math.min(1, vividness * 2)
  const tone = (name: keyof typeof tones) => paint([tones[name][0], tones[name][1] * tint])

  const sheet = tone("sheet")
  return {
    sheet,
    label: tone("label"),
    labelSecondary: tone("labelSecondary"),
    accent: readableAccent(),
    separator: tone("separator"),
    fill: tone("fill"),
    fillPressed: tone("fillPressed"),
  }

  /** Halves the range until the lightness sits just past the contrast it needs. */
  function readableAccent(): string {
    const colorAt = (lightness: number) => paint([lightness, accentChroma * vividness])
    let [tooClose, farEnough] = appearance === "light" ? [1, 0] : [0, 1]
    for (let step = 0; step < 10; step++) {
      const middle = (tooClose + farEnough) / 2
      if (contrast(colorAt(middle), sheet) >= accentContrast) farEnough = middle
      else tooClose = middle
    }
    return colorAt(farEnough)
  }
}
