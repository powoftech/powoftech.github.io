import { describe, expect, it } from "vite-plus/test"

import { berlin, home, sydney } from "./testing"
import { daysFrom, formatClock, formatDate, formatHour, HOUR, minutesIntoDay } from "./time"

describe("the time in a place", () => {
  // Half past midnight in the city, and still the day before in Berlin.
  const instant = Date.parse("2026-12-31T17:30:00Z")

  it.each([
    [home, "12:30 AM"],
    [berlin, "6:30 PM"],
    [sydney, "4:30 AM"],
  ])("does not depend on where the browser is, %#", (place, clock) => {
    expect(formatClock(minutesIntoDay(instant, place))).toBe(clock)
  })

  it.each([
    [home, "1 Jan 2027"],
    [berlin, "31 Dec 2026"],
    [sydney, "1 Jan 2027"],
  ])("has the date of the place, %#", (place, date) => {
    expect(formatDate(instant, place)).toBe(date)
  })

  it("changes the date at midnight there", () => {
    const midnight = Date.parse("2027-01-01T00:00:00+07:00")
    expect(formatDate(midnight - 1, home)).toBe("31 Dec 2026")
    expect(formatDate(midnight, home)).toBe("1 Jan 2027")
  })

  it("shows midnight and noon as 12", () => {
    expect(formatClock(0)).toBe("12:00 AM")
    expect(formatClock(720)).toBe("12:00 PM")
    expect(formatClock(1439.9)).toBe("11:59 PM")
    expect([0, 9, 12, 23].map((hour) => formatHour(hour * 60))).toEqual([
      "12 AM",
      "9 AM",
      "12 PM",
      "11 PM",
    ])
  })

  it("keeps the minutes of a place that is half an hour off", () => {
    expect(formatHour(19.5 * 60)).toBe("7:30 PM")
  })

  it("can be another day somewhere else", () => {
    const [now, evening] = [Date.parse("2027-01-01T14:00+07:00"), 9 * HOUR]
    expect([home, berlin].map((place) => daysFrom(now, now, place))).toEqual([0, 0])
    expect([home, berlin, sydney].map((place) => daysFrom(now, now + evening, place))).toEqual([
      0, 0, 1,
    ])
    expect([home, berlin].map((place) => daysFrom(now, now - evening, place))).toEqual([0, -1])
  })
})
