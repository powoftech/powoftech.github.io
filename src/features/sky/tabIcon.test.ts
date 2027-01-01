import { expect, it } from "vite-plus/test"

import { createFrame } from "./frame"
import { tabIcon } from "./tabIcon"
import { home, instantAt } from "./testing"

const at = (time: string) => createFrame(instantAt("2027-01-01", time), home, 0, "light")
const windows = "#ffdf9e"

it("wears the colors of the sky", () => {
  for (const time of ["06:00", "12:00", "17:38", "21:00"]) {
    const frame = at(time)
    const icon = tabIcon(frame)
    for (const color of [frame.colors.zenith, frame.colors.middle, frame.colors.horizon]) {
      expect(icon).toContain(`stop-color="${color}"`)
    }
  }
})

it("lights its windows after sunset", () => {
  expect(tabIcon(at("12:00"))).not.toContain(windows)
  expect(tabIcon(at("21:00"))).toContain(`<g opacity="1.00">`)
  expect(tabIcon(at("21:00"))).toContain(windows)
})

it("stays the same for as long as the sky does", () => {
  expect(tabIcon(at("12:00"))).toBe(tabIcon(at("12:01")))
})
