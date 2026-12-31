import { describe, expect, it } from "vite-plus/test"

import { contrast, hexToOklab, luminance, mixOklab, oklabToHex } from "../../lib/color"
import type { Oklab } from "../../lib/color"
import { sunAt } from "./astronomy"
import { darkness, pantone, skyColors } from "./palette"
import type { Appearance, SkyColors } from "./palette"
import { instantAt } from "./time"

const noon = Date.parse("2027-01-01T12:00:00+07:00")
const appearances: Appearance[] = ["light", "dark"]
const everyTenMinutes = Array.from({ length: 144 }, (_, index) => index * 10)

/** The color a little way below the top of the sky. Mirrors the gradient in SkyHero.css. */
function gradientAt({ zenith, middle, horizon }: SkyColors, y: number): string {
  const [top, half, low] = [zenith, middle, horizon].map(hexToOklab) as [Oklab, Oklab, Oklab]
  const stops = [
    [0, top],
    [0.36, mixOklab(half, top, 0.22)],
    [0.5, mixOklab(low, half, 0.7)],
    [0.78, mixOklab(low, half, 0.2)],
    [1, low],
  ] as const
  const next = Math.max(
    1,
    stops.findIndex(([place]) => place >= y),
  )
  const [[from, above], [to, below]] = [stops[next - 1]!, stops[next]!]
  return oklabToHex(mixOklab(above, below, (y - from) / (to - from)))
}

describe("skyColors", () => {
  it.each(appearances)("keeps text readable all day in %s appearance", (appearance) => {
    for (const minutes of everyTenMinutes) {
      for (const cloud of [0, 0.5, 1]) {
        const colors = skyColors(sunAt(instantAt(noon, minutes)), cloud, appearance)
        expect(contrast(colors.ink, colors.horizon)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it.each(appearances)("keeps the letters of the name readable in %s appearance", (appearance) => {
    // On the shortest screens they reach up to the middle of the sky.
    const places = [0.5, 0.57, 0.65, 0.75, 0.85, 0.95]
    for (const date of ["2027-01-01", "2027-04-18", "2027-06-21", "2027-10-01"]) {
      const day = Date.parse(`${date}T12:00:00+07:00`)
      const contrasts = everyTenMinutes.flatMap((minutes) => {
        const sun = sunAt(instantAt(day, minutes))
        return [0, 0.5, 1].flatMap((cloud) => {
          const colors = skyColors(sun, cloud, appearance)
          return places.map((y) => contrast(colors.ink, gradientAt(colors, y)))
        })
      })
      // One comparison for all of them, because thousands take seconds on a busy computer.
      expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(3)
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
