import { afterEach, expect, it, vi } from "vite-plus/test"

import { forecast, instantAt } from "../sky/testing"
import { HOUR } from "../sky/time"
import { conditionsAt, renewForecast } from "./forecast"

const noon = instantAt("2027-01-01", "12:00")
/** One degree for each hour of the day, and 99 for the observation. */
const kept = {
  askedAt: noon,
  forecast: {
    ...forecast({}, (hour) => ({ temperature: hour })),
    current: { ...forecast().current, temperature: 99 },
  },
}

afterEach(() => vi.unstubAllGlobals())

it("keeps the last forecast when the service refuses", async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("{}", { status: 429 })))
  expect(await renewForecast(kept, noon + HOUR)).toBe(kept)
  expect(await renewForecast(null, noon)).toBeNull()
})

it("shows what was observed right after asking", () => {
  expect(conditionsAt(kept, noon)?.temperature).toBe(99)
})

it("goes by the hour when the forecast is older", () => {
  expect(conditionsAt(kept, noon + 5 * HOUR)?.temperature).toBe(17)
  expect(conditionsAt(kept, noon + 30 * HOUR)?.temperature).toBe(42)
})

it("knows nothing once the forecast has run out", () => {
  expect(conditionsAt(kept, noon + 36 * HOUR)).toBeNull()
  expect(conditionsAt(null, noon)).toBeNull()
})
