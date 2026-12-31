import { describe, expect, it } from "vite-plus/test"

import { berlin, home, sydney } from "./testing"
import { formatClock, formatHour, minutesIntoDay } from "./time"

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

  it("shows midnight and noon as 12", () => {
    expect(formatClock(0)).toBe("12:00 AM")
    expect(formatClock(720)).toBe("12:00 PM")
    expect(formatClock(1439.9)).toBe("11:59 PM")
    expect([0, 9, 12, 23].map(formatHour)).toEqual(["12 AM", "9 AM", "12 PM", "11 PM"])
  })
})
