import { describe, expect, it } from "vite-plus/test"

import { sunAt, sunTimes } from "./astronomy"
import { altitudeToY, hourToX, minutesToX, xToHour } from "./projection"
import { berlin, home, instantAt, sydney, tromso } from "./testing"
import { MINUTES_PER_DAY } from "./time"

const dates = ["2027-01-01", "2027-04-18", "2027-06-21", "2027-08-25"]
const everyMinute = Array.from({ length: MINUTES_PER_DAY }, (_, minutes) => minutes)

describe.each([home, berlin, sydney, tromso])("the sun's place over $city", (place) => {
  it.each(dates)("moves steadily from one edge to the other on %s", (date) => {
    const times = sunTimes(instantAt(date, 720, place), place)
    const places = everyMinute.map((minutes) => minutesToX(minutes, times))
    expect(places[0]).toBeCloseTo(0.045)
    expect(minutesToX(MINUTES_PER_DAY, times)).toBeCloseTo(0.955)
    expect(places.every((x, index) => index === 0 || x > places[index - 1]!)).toBe(true)
  })

  it.each(dates)("keeps the whole disc on screen on %s, even overhead", (date) => {
    // The disc is at most 28% of the sky's height. See --sun-size in SkyHero.css.
    const heights = everyMinute.map((minutes) =>
      altitudeToY(sunAt(instantAt(date, minutes, place), place).altitude),
    )
    expect(Math.min(...heights)).toBeGreaterThan(0.14)
  })
})

describe("the line of the day", () => {
  it("finds the hour under a pointer, all the way out to the edges", () => {
    for (let hour = 0; hour < 24; hour++) expect(xToHour(hourToX(hour) + 0.01)).toBe(hour)
    expect([0, 1].map(xToHour)).toEqual([0, 23])
  })
})
