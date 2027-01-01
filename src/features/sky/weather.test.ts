import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { conditions, forecast, home, instantAt, newYork } from "./testing"
import { HOUR } from "./time"
import {
  dayFrom,
  describeWeather,
  hourAt,
  loadWeather,
  parseWeather,
  rangeOf,
  weatherAt,
} from "./weather"

const NOW = Date.parse("2027-01-01T12:00:00+07:00")

const always = (value: number) => Array.from({ length: 72 }, () => value)
const times = ["2026-12-31", "2027-01-01", "2027-01-02"].flatMap((date) =>
  Array.from({ length: 24 }, (_, hour) => `${date}T${String(hour).padStart(2, "0")}:00`),
)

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
      uv_index: 6.4,
      ...current,
    },
    hourly: {
      time: times,
      cloud_cover: times.map((_, hour) => hour),
      precipitation: always(0),
      weather_code: always(3),
      temperature_2m: always(28),
      precipitation_probability: times.map((_, hour) => hour),
      wind_speed_10m: always(5),
      wind_direction_10m: always(90),
      relative_humidity_2m: always(75),
      uv_index: always(3),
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
      chance: 36,
      wind: 8,
      windFrom: 120,
      humidity: 70,
      uv: 6.4,
      air: null,
    })
  })

  it("has every hour from yesterday to tomorrow", () => {
    const { start, hourly } = parseWeather(response())
    expect(start).toBe(instantAt("2026-12-31", 0))
    expect(hourly).toHaveLength(72)
    expect(hourly[36]).toMatchObject({ cloud: 0.36, chance: 36, temperature: 28 })
  })

  it("keeps the rest of the weather when there is no UV index", () => {
    const { current, hourly } = parseWeather(
      response({ uv_index: undefined }, { uv_index: undefined }),
    )
    expect([current.uv, hourly[12]!.uv]).toEqual([null, null])
    expect(current.temperature).toBe(30.4)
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
    ["an hour is missing", response({}, { temperature_2m: always(28).slice(1) })],
    [
      "a value is empty",
      response({}, { precipitation_probability: [...always(0).slice(1), null] }),
    ],
    ["a field is missing", response({ wind_speed_10m: undefined })],
    ["it is something else", { current: {} }],
  ])("throws when %s", (_, malformed) => {
    expect(() => parseWeather(malformed)).toThrow(TypeError)
  })
})

describe("the weather at a moment", () => {
  const now = instantAt("2027-01-01", "14:20")
  const at = (time: string, date = "2027-01-01") => instantAt(date, time)
  // A tenth more cloud with every hour from 2 PM on, and overcast right now.
  const clouding = {
    ...forecast({}, (hour) => ({
      cloud: Math.min(1, Math.max(0, (hour - 14) / 10)),
      temperature: hour,
    })),
    current: conditions({ cloud: 1, temperature: 40 }),
  }
  const cloudAt = (time: string) => weatherAt(clouding, at(time), now).cloud

  it("is the observation now, and the forecast at a full hour", () => {
    expect(weatherAt(clouding, now, now)).toEqual(clouding.current)
    expect(weatherAt(clouding, at("18:00"), now)).toEqual(hourAt(clouding, at("18:00")))
    expect(weatherAt(clouding, at("14:00"), now)).toEqual(hourAt(clouding, at("14:00")))
  })

  it("changes gradually in between", () => {
    expect(cloudAt("18:30")).toBeCloseTo(0.45)
    expect(cloudAt("14:10")).toBeCloseTo(0.5)
    expect(cloudAt("14:40")).toBeCloseTo(0.55)
    const minutes = Array.from({ length: 180 }, (_, minute) => minute * 60_000)
    const clouds = minutes.map((minute) => weatherAt(clouding, at("13:00") + minute, now).cloud)
    const jumps = clouds.slice(1).map((cloud, index) => Math.abs(cloud - clouds[index]!))
    expect(Math.max(...jumps)).toBeLessThan(0.06)
  })

  it("is that of the nearest hour where the forecast ends", () => {
    expect(hourAt(clouding, at("5:00", "2026-12-20")).temperature).toBe(-24)
    expect(hourAt(clouding, at("5:00", "2027-01-20")).temperature).toBe(47)
    expect(weatherAt(clouding, at("5:00", "2027-01-20"), now).cloud).toBe(1)
  })

  it("comes in whole days", () => {
    const midnight = at("0:00")
    const hours = (from: number) => dayFrom(clouding, from).map(({ temperature }) => temperature)
    expect(hours(midnight)).toEqual(Array.from({ length: 24 }, (_, hour) => hour))
    expect(hours(midnight - 24 * HOUR)[0]).toBe(-24)
    expect(hours(midnight + 24 * HOUR).at(-1)).toBe(47)
    expect(hours(midnight + 48 * HOUR)).toEqual([])
    expect(hours(midnight - 48 * HOUR)).toEqual([])
  })

  it("is known for both places within a range", () => {
    const there = forecast({}, undefined, newYork)
    expect(rangeOf([clouding])).toEqual([at("0:00", "2026-12-31"), at("23:00", "2027-01-02")])
    expect(rangeOf([clouding, there])).toEqual([
      instantAt("2026-12-31", 0, newYork),
      at("23:00", "2027-01-02"),
    ])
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
