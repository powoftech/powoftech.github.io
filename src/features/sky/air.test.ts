import { describe, expect, it } from "vite-plus/test"

import { parseAir, withAir } from "./air"
import { forecast } from "./testing"
import { HOUR } from "./time"

const response = (hourly: Record<string, unknown> = {}) => ({
  utc_offset_seconds: 25200,
  current: { time: "2027-01-01T08:00", us_aqi: 78, european_aqi: 44 },
  hourly: {
    time: ["2026-12-31T00:00"],
    us_aqi: Array.from({ length: 72 }, (_, hour) => 60 + hour),
    european_aqi: Array.from({ length: 72 }, (_, hour) => 30 + hour),
    ...hourly,
  },
})

describe("parseAir", () => {
  it("reads both scales, now and for each hour", () => {
    const { current, start, hourly } = parseAir(response())
    expect(current).toEqual({ us: 78, european: 44 })
    expect(start).toBe(Date.parse("2026-12-31T00:00+07:00"))
    expect(hourly).toHaveLength(72)
    expect(hourly[8]).toEqual({ us: 68, european: 38 })
  })

  it("leaves an hour unknown when either scale is missing", () => {
    const { hourly } = parseAir(response({ european_aqi: [30, null] }))
    expect(hourly.slice(0, 3)).toEqual([{ us: 60, european: 30 }, null, null])
  })

  it.each([
    ["an error", { error: true, reason: "…" }],
    ["nothing", null],
    ["an answer without hours", { current: {}, hourly: {} }],
    ["hours without a time", response({ time: ["soon"] })],
  ])("throws on %s", (_, other) => {
    expect(() => parseAir(other)).toThrow(TypeError)
  })
})

describe("withAir", () => {
  it("changes nothing else about the weather", () => {
    const weather = forecast({ air: null, temperature: 31 })
    const air = parseAir(response())
    const both = withAir(weather, air)
    expect(both.current).toEqual({ ...weather.current, air: { us: 78, european: 44 } })
    expect(both.hourly[3]).toEqual({ ...weather.hourly[3], air: { us: 63, european: 33 } })
    expect(both.utcOffsetMinutes).toBe(weather.utcOffsetMinutes)
  })

  it("goes by the time, in case one of them is from before midnight", () => {
    const weather = forecast({ air: null })
    const air = parseAir(response())
    const both = withAir(weather, { ...air, start: air.start - 24 * HOUR })
    expect(both.hourly[3]!.air).toEqual({ us: 87, european: 57 })
    expect(both.hourly.at(-1)!.air).toBeNull()
  })
})
