import { expect, it, vi } from "vite-plus/test"

import { createFrame } from "../sky/frame"
import { conditions, home, instantAt } from "../sky/testing"
import type { Conditions } from "../sky/weather"
import { drawBanner } from "./banner"
import type { Pixels } from "./clouds"

const clouds = "data:image/png;base64,AAAA"

const at = (
  time: string,
  weather: Conditions | null = conditions(),
  appearance = "light" as const,
) =>
  drawBanner(
    { instant: instantAt("2027-01-01", time), conditions: weather, appearance },
    () => clouds,
  )

it("wears the colors of the sky", () => {
  for (const time of ["06:10", "12:00", "17:33", "21:30"]) {
    const { colors } = createFrame(instantAt("2027-01-01", time), home, 0.4, "light")
    const banner = at(time)
    for (const color of [colors.zenith, colors.horizon]) {
      expect(banner).toContain(`stop-color="${color}"`)
    }
    expect(banner).toContain(`<g fill="${colors.ink}"><path id="name"`)
  }
})

it("says where, when and what the weather is like", () => {
  const banner = at("15:07", conditions({ temperature: 30.6 }))
  expect(banner).toContain(">I’m in Ho Chi Minh City</text>")
  expect(banner).toContain(">3 PM, partly cloudy, 31°C</text>")
})

it("has a clear sky and only the time while the weather is unknown", () => {
  const banner = at("15:07", null)
  expect(banner).toContain(">3 PM</text>")
  expect(banner).not.toContain("<image")
  expect(banner).not.toContain('class="far"')
})

it("shows the sun by day and the stars by night", () => {
  expect(at("12:00")).toContain('id="glow"')
  expect(at("12:00")).not.toContain('class="stars"')
  expect(at("21:30")).not.toContain('id="glow"')
  expect(at("21:30")).toContain('class="stars"')
})

it("lets it rain only when it does", () => {
  expect(at("12:00")).not.toContain('class="far"')
  expect(at("12:00", conditions({ rain: 0.5 }))).toContain('class="far"')
})

it("draws clouds that are wider than the sky, so that they can drift", () => {
  const toUrl = vi.fn<(picture: Pixels) => string>(() => clouds)
  const instant = instantAt("2027-01-01", "12:00")
  drawBanner({ instant, conditions: conditions(), appearance: "light" }, toUrl)
  const { width, height, data } = toUrl.mock.calls[0]![0]
  expect([width, height]).toEqual([375, 85])
  expect(data).toHaveLength(375 * 85 * 4)
  expect(data.some((value) => value > 0)).toBe(true)
})

it("holds still for those who ask for less motion", () => {
  const [before = "", after = ""] = at("21:30", conditions({ rain: 1 })).split("@media")
  expect(before).not.toContain("animation")
  expect(after).toMatch(/^ \(prefers-reduced-motion:no-preference\)/)
})

it("loads nothing, because pictures in a README can't", () => {
  for (const time of ["12:00", "21:30"]) {
    const banner = at(time, conditions({ rain: 0.5 }))
    const addresses = [...banner.matchAll(/(?:href="|url\()([^")]+)/g)].map(
      ([, address]) => address!,
    )
    expect(addresses.every((address) => address.startsWith("#") || address === clouds)).toBe(true)
    expect(banner).not.toMatch(/<script|@import|@font-face|NaN|undefined/)
  }
})
