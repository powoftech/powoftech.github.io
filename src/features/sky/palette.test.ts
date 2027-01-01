import { describe, expect, it } from "vite-plus/test"

import { contrast, hexToOklab, luminance, mixOklab, oklabToHex } from "../../lib/color"
import type { Oklab } from "../../lib/color"
import { darkness, dustColors, pantone, skyColors } from "./palette"
import type { Appearance, SkyColors } from "./palette"

const appearances: Appearance[] = ["light", "dark"]
/** Colors depend only on where the sun is, so this covers every place, day and time on earth. */
const everySun = Array.from({ length: 221 }, (_, index) => -20 + index / 4).flatMap((altitude) => [
  { altitude, rising: true },
  { altitude, rising: false },
])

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
    for (const sun of everySun) {
      for (const cloud of [0, 0.5, 1]) {
        const colors = skyColors(sun, cloud, appearance)
        expect(contrast(colors.ink, colors.horizon)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it.each(appearances)("keeps the letters of the name readable in %s appearance", (appearance) => {
    // On the shortest screens they reach up to the middle of the sky.
    const places = [0.5, 0.57, 0.65, 0.75, 0.85, 0.95]
    const contrasts = everySun.flatMap((sun) =>
      [0, 0.5, 1].flatMap((cloud) => {
        const colors = skyColors(sun, cloud, appearance)
        return places.map((y) => contrast(colors.ink, gradientAt(colors, y)))
      }),
    )
    // One comparison for all of them, because thousands take seconds on a busy computer.
    expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(3)
  })

  it.each(appearances)("keeps text readable in polluted air in %s appearance", (appearance) => {
    for (const sun of everySun) {
      const colors = skyColors(sun, 0, appearance)
      expect(contrast(colors.ink, dustColors(colors).haze)).toBeGreaterThanOrEqual(4.5)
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
    for (const sun of everySun) expect(skyColors(sun, 0, "dark").ink).toBe("#ffffff")
  })
})

describe("darkness", () => {
  it("is zero in daylight and full at night", () => {
    expect(darkness(10)).toBe(0)
    expect(darkness(-20)).toBe(1)
  })
})
