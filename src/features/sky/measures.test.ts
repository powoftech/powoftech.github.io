import { describe, expect, it } from "vite-plus/test"

import {
  atRest,
  effectsOf,
  formatMeasure,
  measures,
  sharedScale,
  unitsFor,
  valuesOf,
} from "./measures"
import type { MeasureName } from "./measures"
import { conditions, forecast } from "./testing"
import type { Forecast } from "./weather"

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

  it.each([
    ["US", 78],
    ["VN", 78],
    [undefined, 78],
    ["DE", 44],
    ["GB", 44],
  ])("put air quality on the scale of the country, %s", (country, index) => {
    const air = { us: 78, european: 44 }
    expect(measures.air.value(conditions({ air }), unitsFor(country))).toBe(index)
  })

  it("use a real minus sign, and never on zero", () => {
    expect(formatMeasure("temperature", -3.6, metric)).toBe("−4°")
    expect(formatMeasure("temperature", -0.2, metric)).toBe("0°")
  })
})

describe("what a number means", () => {
  const meanings = (name: MeasureName, values: readonly number[], units = metric) =>
    values.map((value) => measures[name].meaning?.(value, units))

  it("changes where the scales say so, and with the number that is shown", () => {
    expect(meanings("air", [0, 50, 50.4, 51, 101, 151, 201, 301])).toEqual([
      "good air",
      "good air",
      "good air",
      "moderate air",
      "air unhealthy for some",
      "unhealthy air",
      "very unhealthy air",
      "hazardous air",
    ])
    expect(meanings("air", [20, 21, 41, 61, 81, 101], unitsFor("DE"))).toEqual([
      "good air",
      "fair air",
      "moderate air",
      "poor air",
      "very poor air",
      "extremely poor air",
    ])
    expect(meanings("uv", [0, 2.4, 2.5, 6, 8, 11])).toEqual([
      "low UV",
      "low UV",
      "moderate UV",
      "high UV",
      "very high UV",
      "extreme UV",
    ])
  })

  it("is only said where the number doesn't say it", () => {
    expect(meanings("temperature", [33])).toEqual([undefined])
  })
})

describe("valuesOf", () => {
  it("has nothing to draw until the whole day is known", () => {
    const today = forecast({}, (hour) => (hour === 5 ? { air: null } : {})).hourly.slice(24, 48)
    expect(valuesOf("air", today, metric)).toEqual([])
    expect(valuesOf("rain", today, metric)).toHaveLength(24)
  })
})

describe("sharedScale", () => {
  const scaleOf = (name: MeasureName, ...places: Forecast[]) =>
    sharedScale(
      name,
      places.flatMap(({ hourly }) => hourly),
      metric,
    )

  it("covers every place and hour it is given, as far as they are known", () => {
    const cold = forecast({}, (hour) => ({ temperature: -1 + Math.max(0, hour) / 4 }))
    const hot = forecast({}, (hour) => ({ temperature: 26 + Math.max(0, hour) / 4 }))
    expect(scaleOf("temperature", cold, hot)).toEqual([-1, 37.75])
    const gaps = forecast({ air: null }, (hour) =>
      hour === 5 ? { air: { us: 130, european: 70 } } : {},
    )
    expect(scaleOf("air", gaps)).toEqual([0, 130])
    expect(scaleOf("air", forecast({ air: null }))).toBeNull()
  })

  it("does not make a steady day look dramatic", () => {
    expect(scaleOf("temperature", forecast({ temperature: 27 }))).toEqual([21, 33])
    expect(scaleOf("wind", forecast({ wind: 3 }))).toEqual([0, 20])
    expect(scaleOf("wind", forecast({ wind: 60 }))).toEqual([0, 60])
    expect(scaleOf("humidity", forecast({ humidity: 60 }))).toEqual([0, 100])
    expect(scaleOf("uv", forecast({ uv: 1 }))).toEqual([0, 8])
    expect(scaleOf("uv", forecast({ uv: 12 }))).toEqual([0, 12])
    expect(scaleOf("air", forecast({ air: { us: 42, european: 25 } }))).toEqual([0, 100])
    expect(scaleOf("air", forecast({ air: { us: 180, european: 90 } }))).toEqual([0, 180])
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

  it("is dustier the more polluted the air, and the same for everyone", () => {
    const dust = (us: number) => effectsOf("air", conditions({ air: { us, european: 0 } })).dust
    expect([0, 150, 300, 500].map(dust)).toEqual([0, 0.5, 1, 1])
    expect(effectsOf("air", conditions({ air: null }))).toEqual(atRest)
  })

  it("has as many rings as the UV index says, up to what fits", () => {
    const rings = (uv: number | null) => effectsOf("uv", conditions({ uv })).rings
    expect([0, 0.4, 6.6, 7.4, 20].map(rings)).toEqual([0, 0, 7, 7, 16])
    expect(rings(null)).toBe(0)
  })
})
