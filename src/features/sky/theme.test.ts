import { describe, expect, it } from "vite-plus/test"

import { contrast, hexToOklab, mixOklab, oklabToHex } from "../../lib/color"
import { sunAt } from "./astronomy"
import { pantone, skyColors } from "./palette"
import type { Appearance } from "./palette"
import { home, instantAt } from "./testing"
import { themeFrom, tintsFrom } from "./theme"

const appearances: Appearance[] = ["light", "dark"]

const colorsAt = (minutes: number, cloud: number, appearance: Appearance) =>
  skyColors(sunAt(instantAt("2027-01-01", minutes), home), cloud, appearance)
const themeAt = (minutes: number, cloud: number, appearance: Appearance) =>
  themeFrom(colorsAt(minutes, cloud, appearance).horizon, appearance)

/** The page's colors down the sky, from its top to the horizon. Mixed as in ContactLine.css. */
function tintsAt(minutes: number, cloud: number, appearance: Appearance): string[] {
  const colors = colorsAt(minutes, cloud, appearance)
  const { sheet } = themeFrom(colors.horizon, appearance)
  const { zenith, middle, horizon } = tintsFrom(colors, sheet, appearance)
  const between = (from: string, to: string) =>
    oklabToHex(mixOklab(hexToOklab(from), hexToOklab(to), 0.5))
  return [zenith, between(zenith, middle), middle, between(middle, horizon), horizon]
}

const hue = (hex: string) => {
  const { a, b } = hexToOklab(hex)
  return (Math.atan2(b, a) * 180) / Math.PI
}
const hueGap = (first: string, second: string) => {
  const gap = Math.abs(hue(first) - hue(second)) % 360
  return Math.min(gap, 360 - gap)
}
const distance = (first: string, second: string) => {
  const [from, to] = [hexToOklab(first), hexToOklab(second)]
  return Math.hypot(from.l - to.l, from.a - to.a, from.b - to.b)
}

describe("themeFrom", () => {
  it.each(appearances)("keeps text readable all day in %s appearance", (appearance) => {
    for (let minutes = 0; minutes < 1440; minutes += 10) {
      for (const cloud of [0, 0.5, 1]) {
        const theme = themeAt(minutes, cloud, appearance)
        for (const surface of [theme.sheet, theme.fill, theme.fillPressed]) {
          for (const text of [theme.label, theme.labelSecondary, theme.accent]) {
            expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5)
          }
        }
      }
    }
  })

  it.each([pantone.aquaSplash, pantone.galaxyBlue, pantone.virtualPink])(
    "keeps the hue of %s",
    (sky) => {
      for (const appearance of appearances) {
        const { accent, fill } = themeFrom(sky, appearance)
        expect(hueGap(accent, sky)).toBeLessThan(15)
        expect(hueGap(fill, sky)).toBeLessThan(15)
      }
    },
  )

  it.each(appearances)("never jumps from one minute to the next in %s appearance", (appearance) => {
    for (let minutes = 1; minutes < 1440; minutes++) {
      const [before, after] = [themeAt(minutes - 1, 0, appearance), themeAt(minutes, 0, appearance)]
      expect(distance(before.sheet, after.sheet)).toBeLessThan(0.01)
      expect(distance(before.accent, after.accent)).toBeLessThan(0.04)
    }
  })

  it("copes with a sky that has no color", () => {
    expect(themeFrom("#808080", "light").accent).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe("tintsFrom", () => {
  it.each(appearances)(
    "stays readable on the sheet and on a card in %s appearance",
    (appearance) => {
      for (let minutes = 0; minutes < 1440; minutes += 10) {
        for (const cloud of [0, 0.5, 1]) {
          const { sheet, fill } = themeAt(minutes, cloud, appearance)
          for (const tint of tintsAt(minutes, cloud, appearance)) {
            expect(contrast(tint, sheet)).toBeGreaterThanOrEqual(4.5)
            expect(contrast(tint, fill)).toBeGreaterThanOrEqual(4.5)
          }
        }
      }
    },
  )

  it("goes from the color overhead to the color at the horizon", () => {
    // Just after sunset the sky is blue above and pink below.
    const sunset = 17 * 60 + 40
    const { zenith, horizon } = colorsAt(sunset, 0, "light")
    const tints = tintsAt(sunset, 0, "light")
    expect(hueGap(tints.at(0)!, zenith)).toBeLessThan(15)
    expect(hueGap(tints.at(-1)!, horizon)).toBeLessThan(15)
    expect(hueGap(zenith, horizon)).toBeGreaterThan(60)
  })

  it.each(appearances)("never jumps from one minute to the next in %s appearance", (appearance) => {
    let before = tintsAt(0, 0, appearance)
    for (let minutes = 1; minutes < 1440; minutes++) {
      const after = tintsAt(minutes, 0, appearance)
      const steps = after.map((tint, index) => distance(before[index]!, tint))
      expect(Math.max(...steps)).toBeLessThan(0.04)
      before = after
    }
  })
})
