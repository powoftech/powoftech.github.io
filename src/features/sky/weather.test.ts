import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { home } from "./testing"
import { describeWeather, loadWeather, parseWeather } from "./weather"

const NOW = Date.parse("2027-01-01T12:00:00+07:00")

const allDay = (value: number) => Array.from({ length: 24 }, () => value)

function response(current: Record<string, unknown> = {}, hourly: Record<string, unknown> = {}) {
  return {
    utc_offset_seconds: 25200,
    current: {
      time: "2027-01-01T12:00",
      interval: 900,
      cloud_cover: 80,
      precipitation: 0.5,
      weather_code: 61,
      temperature_2m: 30.4,
      wind_speed_10m: 8,
      wind_direction_10m: 120,
      relative_humidity_2m: 70,
      ...current,
    },
    hourly: {
      cloud_cover: Array.from({ length: 24 }, (_, hour) => hour * 4),
      precipitation: allDay(0),
      weather_code: allDay(3),
      temperature_2m: allDay(28),
      precipitation_probability: Array.from({ length: 24 }, (_, hour) => hour),
      wind_speed_10m: allDay(5),
      wind_direction_10m: allDay(90),
      relative_humidity_2m: allDay(75),
      ...hourly,
    },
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
    [71, 1, "snowing"],
    [85, 1, "snowing"],
    [75, 1, "snowing hard"],
    [95, 1, "stormy"],
  ])("describes code %i at %f cloud as %s", (code, cloud, expected) => {
    expect(describeWeather(code, cloud)).toBe(expected)
  })
})

describe("parseWeather", () => {
  it("scales the latest rain to an hourly rate, and takes its chance from the forecast", () => {
    const { current, utcOffsetMinutes } = parseWeather(response())
    expect(utcOffsetMinutes).toBe(420)
    expect(current).toEqual({
      cloud: 0.8,
      rain: 0.5,
      snow: false,
      description: "raining",
      temperature: 30.4,
      chance: 12,
      wind: 8,
      windFrom: 120,
      humidity: 70,
    })
  })

  it.each([
    ["when it snows", { weather_code: 73, temperature_2m: 2 }, true],
    ["when it would, because it is freezing", { weather_code: 3, temperature_2m: -4 }, true],
    ["but not for freezing rain", { weather_code: 66, temperature_2m: -1 }, false],
    ["nor on a mild day", { weather_code: 3, temperature_2m: 6 }, false],
  ])("expects snow %s", (_, current, snow) => {
    expect(parseWeather(response(current)).current.snow).toBe(snow)
  })

  it.each([
    ["an hour is missing", response({}, { temperature_2m: allDay(28).slice(1) })],
    [
      "a value is empty",
      response({}, { precipitation_probability: [...allDay(0).slice(1), null] }),
    ],
    ["a field is missing", response({ wind_speed_10m: undefined })],
    ["it is something else", { current: {} }],
  ])("throws when %s", (_, malformed) => {
    expect(() => parseWeather(malformed)).toThrow(TypeError)
  })
})

describe("loadWeather", () => {
  it("reuses an answer for a quarter of an hour, for each place", async () => {
    stubStorage()
    const fetch = stubFetch(async () => Response.json(response()))
    await loadWeather(home, NOW)
    await loadWeather(home, NOW + 60_000)
    expect(fetch).toHaveBeenCalledTimes(1)
    await loadWeather({ latitude: 40.8, longitude: -74 }, NOW)
    expect(fetch).toHaveBeenCalledTimes(2)
    await loadWeather(home, NOW + 16 * 60_000)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it.each([
    ["the network fails", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["the request times out", async () => Promise.reject(new DOMException("", "TimeoutError"))],
    ["the service is unavailable", async () => new Response("", { status: 503 })],
    ["the body isn't JSON", async () => new Response("<html>")],
    ["fields are missing", async () => Response.json({ current: {} })],
  ])("resolves to null when %s", async (_, implementation) => {
    stubStorage()
    stubFetch(implementation)
    await expect(loadWeather(home, NOW)).resolves.toBeNull()
  })

  it("still works when storage is blocked", async () => {
    vi.stubGlobal("sessionStorage", undefined)
    stubFetch(async () => Response.json(response()))
    await expect(loadWeather(home, NOW)).resolves.not.toBeNull()
  })
})
