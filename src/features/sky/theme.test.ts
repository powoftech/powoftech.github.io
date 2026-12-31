import { describe, expect, it } from "vite-plus/test"

import { contrast, hexToOklab } from "../../lib/color"
import { sunAt } from "./astronomy"
import { pantone, skyColors } from "./palette"
import type { Appearance } from "./palette"
import { themeFrom } from "./theme"
import { instantAt } from "./time"

const noon = Date.parse("2027-01-01T12:00:00+07:00")
const appearances: Appearance[] = ["light", "dark"]

const themeAt = (minutes: number, cloud: number, appearance: Appearance) =>
  themeFrom(skyColors(sunAt(instantAt(noon, minutes)), cloud, appearance).horizon, appearance)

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
