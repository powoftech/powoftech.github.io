import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { locateVisitor, parseWhereabouts } from "./locate"
import { distanceBetween } from "./place"
import { berlin, home, sydney } from "./testing"

const answer = (overrides: Record<string, unknown> = {}) => ({
  accuracy: 20,
  city: "New York",
  country_code: "US",
  latitude: "40.8123",
  longitude: "-73.9682",
  ...overrides,
})

const newYork = { city: "New York", countryCode: "US", latitude: 40.8, longitude: -74 }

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

describe("parseWhereabouts", () => {
  it("keeps the city, and coordinates that are only as exact as needed", () => {
    expect(parseWhereabouts(answer())).toEqual(newYork)
  })

  it.each([
    ["there is no city", { city: undefined }],
    ["it only knows the country", { accuracy: 1000 }],
  ])("gives up when %s", (_, overrides) => {
    expect(parseWhereabouts(answer(overrides))).toBeNull()
  })

  it("rejects an answer without coordinates", () => {
    expect(() => parseWhereabouts(answer({ latitude: "nil" }))).toThrow(TypeError)
  })
})

describe("locateVisitor", () => {
  it("asks once, even when the answer is too vague to use", async () => {
    for (const [response, expected] of [
      [answer(), newYork],
      [answer({ accuracy: 1000 }), null],
    ] as const) {
      stubStorage()
      const fetch = stubFetch(async () => Response.json(response))
      await expect(locateVisitor()).resolves.toEqual(expected)
      await expect(locateVisitor()).resolves.toEqual(expected)
      expect(fetch).toHaveBeenCalledTimes(1)
    }
  })

  it.each([
    ["it is blocked", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["it takes too long", async () => Promise.reject(new DOMException("", "TimeoutError"))],
    ["it is out of order", async () => new Response("", { status: 503 })],
    ["it makes no sense", async () => Response.json({ hello: "world" })],
  ])("resolves to null when %s", async (_, implementation) => {
    stubStorage()
    stubFetch(implementation)
    await expect(locateVisitor()).resolves.toBeNull()
  })
})

describe("distanceBetween", () => {
  it("matches known distances", () => {
    expect(distanceBetween(home, home)).toBe(0)
    expect(distanceBetween(berlin, sydney)).toBeCloseTo(16_090, -2)
    // From the city center to Bien Hoa next door, and across the date line.
    expect(distanceBetween(home, { latitude: 10.95, longitude: 106.82 })).toBeCloseTo(23, 0)
    const [fiji, samoa] = [
      { latitude: -17.8, longitude: 178 },
      { latitude: -13.8, longitude: -171.8 },
    ]
    expect(distanceBetween(fiji, samoa)).toBeCloseTo(1180, -2)
  })
})
