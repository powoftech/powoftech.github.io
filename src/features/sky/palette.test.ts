import { describe, expect, it } from "vite-plus/test"

import { contrast, luminance } from "../../lib/color"
import { sunAt } from "./astronomy"
import { darkness, pantone, skyColors } from "./palette"
import type { Appearance } from "./palette"
import { instantAt } from "./time"

const noon = Date.parse("2027-01-01T12:00:00+07:00")
const appearances: Appearance[] = ["light", "dark"]
const everyTenMinutes = Array.from({ length: 144 }, (_, index) => index * 10)

describe("skyColors", () => {
  it.each(appearances)("keeps text readable all day in %s appearance", (appearance) => {
    for (const minutes of everyTenMinutes) {
      for (const cloud of [0, 0.5, 1]) {
        const colors = skyColors(sunAt(instantAt(noon, minutes)), cloud, appearance)
        expect(contrast(colors.ink, colors.horizon)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it("shows Aqua Splash by day and Galaxy Blue at night", () => {
    expect(skyColors({ altitude: 60, rising: true }, 0, "light").middle).toBe(pantone.aquaSplash)
    expect(skyColors({ altitude: -40, rising: false }, 0, "light").horizon).toBe(pantone.galaxyBlue)
  })

  it("tells sunrise and sunset apart", () => {
    const sunrise = skyColors({ altitude: 0, rising: true }, 0, "light")
    const sunset = skyColors({ altitude: 0, rising: false }, 0, "light")
    expect(sunrise.horizon).not.toBe(sunset.horizon)
  })

  it("dims midday in dark appearance and always uses white text there", () => {
    const light = skyColors({ altitude: 60, rising: true }, 0, "light")
    const dark = skyColors({ altitude: 60, rising: true }, 0, "dark")
    expect(luminance(dark.horizon)).toBeLessThan(luminance(light.horizon) / 2)
    for (const minutes of everyTenMinutes) {
      expect(skyColors(sunAt(instantAt(noon, minutes)), 0, "dark").ink).toBe("#ffffff")
    }
  })
})

describe("darkness", () => {
  it("is zero in daylight and full at night", () => {
    expect(darkness(10)).toBe(0)
    expect(darkness(-20)).toBe(1)
  })
})
