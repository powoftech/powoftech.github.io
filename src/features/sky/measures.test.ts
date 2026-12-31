import { describe, expect, it } from "vite-plus/test"

import { atRest, effectsOf, formatMeasure, sharedScale, unitsFor } from "./measures"
import { conditions, day } from "./testing"

const metric = unitsFor()

describe("units", () => {
  it.each([
    ["US", "91°", "4 mph"],
    ["GB", "33°", "4 mph"],
    ["DE", "33°", "6 km/h"],
    [undefined, "33°", "6 km/h"],
  ])("follow the country, %s", (country, temperature, wind) => {
    const units = unitsFor(country)
    expect(formatMeasure("temperature", 33, units)).toBe(temperature)
    expect(formatMeasure("wind", 6, units)).toBe(wind)
  })

  it("use a real minus sign, and never on zero", () => {
    expect(formatMeasure("temperature", -3.6, metric)).toBe("−4°")
    expect(formatMeasure("temperature", -0.2, metric)).toBe("0°")
  })
})

describe("sharedScale", () => {
  it("covers all the days it is given", () => {
    const cold = day({}, (hour) => ({ temperature: -1 + hour / 4 }))
    const hot = day({}, (hour) => ({ temperature: 26 + hour / 4 }))
    expect(sharedScale("temperature", [cold.hourly, hot.hourly])).toEqual([-1, 31.75])
  })

  it("does not make a steady day look dramatic", () => {
    expect(sharedScale("temperature", [day({ temperature: 27 }).hourly])).toEqual([21, 33])
    expect(sharedScale("wind", [day({ wind: 3 }).hourly])).toEqual([0, 20])
    expect(sharedScale("wind", [day({ wind: 60 }).hourly])).toEqual([0, 60])
    expect(sharedScale("humidity", [day({ humidity: 60 }).hourly])).toEqual([0, 100])
  })
})

describe("effectsOf", () => {
  it("changes nothing until a number is touched", () => {
    expect(effectsOf(null, conditions({ wind: 80, humidity: 100 }))).toEqual(atRest)
  })

  it("fills the letters higher the hotter it is", () => {
    const level = (temperature: number) =>
      effectsOf("temperature", conditions({ temperature })).level
    expect([-40, -20, 45, 50].map(level)).toEqual([0, 0, 1, 1])
    expect(level(33) - level(-1)).toBeGreaterThan(0.5)
  })

  it("rains as thickly as rain is likely", () => {
    expect(effectsOf("rain", conditions({ chance: 0 })).falling).toBe(0)
    expect(effectsOf("rain", conditions({ chance: 88 })).falling).toBeCloseTo(0.88)
  })

  it("leans the way the wind blows, seen while looking south", () => {
    const lean = (windFrom: number, wind = 45) =>
      effectsOf("wind", conditions({ windFrom, wind })).lean
    expect(lean(90)).toBe(1)
    expect(lean(270)).toBe(-1)
    // A breeze still shows, and a storm doesn't tip the letters over.
    expect(lean(90, 6)).toBeGreaterThan(0.3)
    expect(lean(90, 120)).toBe(1)
  })

  it("is mistier the more humid the air", () => {
    const mist = (humidity: number) => effectsOf("humidity", conditions({ humidity })).mist
    expect([20, 30, 100].map(mist)).toEqual([0, 0, 1])
  })
})
