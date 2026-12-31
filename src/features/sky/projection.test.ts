import { describe, expect, it } from "vite-plus/test"

import { sunAt, sunTimes } from "./astronomy"
import { altitudeToY, EDGE, minutesToX, xToMinutes } from "./projection"
import { instantAt, MINUTES_PER_DAY } from "./time"

const dates = ["2027-01-01", "2027-04-18", "2027-06-21", "2027-08-25"]
const noonOn = (date: string) => Date.parse(`${date}T12:00:00+07:00`)
const everyMinute = Array.from({ length: MINUTES_PER_DAY }, (_, minutes) => minutes)

describe.each(dates)("the sun's place on %s", (date) => {
  const noon = noonOn(date)
  const times = sunTimes(noon)

  it("leads back to the same minute", () => {
    for (const minutes of everyMinute) {
      expect(xToMinutes(minutesToX(minutes, times), times)).toBeCloseTo(minutes, 6)
    }
  })

  it("moves steadily from the left edge to the right one", () => {
    const places = everyMinute.map((minutes) => minutesToX(minutes, times))
    expect(places[0]).toBeCloseTo(EDGE)
    expect(places.every((x, index) => index === 0 || x > places[index - 1]!)).toBe(true)
    expect(minutesToX(MINUTES_PER_DAY, times)).toBeCloseTo(1 - EDGE)
  })

  it("keeps the whole disc on screen, even when the sun is overhead", () => {
    // The disc is at most 28% of the sky's height. See --sun-size in SkyHero.css.
    for (const minutes of everyMinute) {
      expect(altitudeToY(sunAt(instantAt(noon, minutes)).altitude)).toBeGreaterThan(0.14)
    }
  })

  it("uses the same sunrise and sunset at any time of the day", () => {
    expect(sunTimes(instantAt(noon, 1))).toEqual(times)
    expect(sunTimes(instantAt(noon, MINUTES_PER_DAY - 1))).toEqual(times)
  })
})

describe("places outside the sky", () => {
  const times = { sunrise: 371, sunset: 1062 }

  it("count as midnight", () => {
    expect(xToMinutes(0, times)).toBe(0)
    expect(xToMinutes(1, times)).toBe(MINUTES_PER_DAY)
  })
})
