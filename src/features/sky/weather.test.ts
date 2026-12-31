import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { clearSky, describeWeather, loadWeather, parseWeather, weatherAt } from "./weather"

const NOW = Date.parse("2027-01-01T12:00:00+07:00")

function response(overrides: Record<string, unknown> = {}) {
  return {
    current: { interval: 900, cloud_cover: 80, precipitation: 0.5, weather_code: 61 },
    hourly: {
      cloud_cover: Array.from({ length: 24 }, (_, hour) => hour * 4),
      precipitation: Array.from({ length: 24 }, () => 0),
      weather_code: Array.from({ length: 24 }, () => 3),
    },
    ...overrides,
  }
}

function stubStorage() {
  const values = new Map<string, string>()
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
}

const stubFetch = (implementation: () => Promise<unknown>) => {
  const fetch = vi.fn(implementation)
  vi.stubGlobal("fetch", fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

describe("describeWeather", () => {
  it.each([
    [0, 0.1, "clear"],
    [2, 0.4, "partly cloudy"],
    [3, 0.7, "cloudy"],
    [3, 1, "overcast"],
    [45, 1, "foggy"],
    [53, 1, "drizzling"],
    [61, 1, "raining"],
    [81, 1, "raining"],
    [82, 1, "raining hard"],
    [95, 1, "stormy"],
  ])("describes code %i at %f cloud as %s", (code, cloud, expected) => {
    expect(describeWeather(code, cloud)).toBe(expected)
  })
})

describe("weatherAt", () => {
  it("blends between hours", () => {
    const weather = parseWeather(response())
    expect(weatherAt(weather, 90).cloud).toBeCloseTo(0.06)
    expect(weatherAt(weather, 1439).cloud).toBeCloseTo(0.92)
  })

  it("is clear when the weather is unknown", () => {
    expect(weatherAt(null, 600)).toBe(clearSky)
  })
})

describe("loadWeather", () => {
  it("scales the latest rain to an hourly rate and reuses the answer", async () => {
    stubStorage()
    const fetch = stubFetch(async () => Response.json(response()))
    const weather = await loadWeather(NOW)
    expect(weather?.current).toEqual({ cloud: 0.8, rain: 0.5, description: "raining" })
    await loadWeather(NOW + 60_000)
    expect(fetch).toHaveBeenCalledTimes(1)
    await loadWeather(NOW + 16 * 60_000)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it.each([
    ["the network fails", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["the request times out", async () => Promise.reject(new DOMException("", "TimeoutError"))],
    ["the service is unavailable", async () => new Response("", { status: 503 })],
    ["the body isn't JSON", async () => new Response("<html>")],
    ["fields are missing", async () => Response.json({ current: {} })],
    ["values are malformed", async () => Response.json(response({ current: { interval: 900 } }))],
  ])("resolves to null when %s", async (_, implementation) => {
    stubStorage()
    stubFetch(implementation)
    await expect(loadWeather(NOW)).resolves.toBeNull()
  })

  it("still works when storage is blocked", async () => {
    vi.stubGlobal("sessionStorage", undefined)
    stubFetch(async () => Response.json(response()))
    await expect(loadWeather(NOW)).resolves.not.toBeNull()
  })
})
