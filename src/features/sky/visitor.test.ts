import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { describeDifference } from "./describe"
import { formatClock } from "./time"
import { minutesAhead, visitorMinutes } from "./visitor"

const winter = Date.parse("2027-01-01T14:00:00+07:00")
const summer = Date.parse("2027-07-01T14:00:00+07:00")

afterEach(() => vi.unstubAllEnvs())

describe("the visitor's time when it is 2 PM in the city", () => {
  it.each([
    ["Europe/Berlin", winter, "8:00 AM", "6 hours ahead of you"],
    ["Europe/Berlin", summer, "9:00 AM", "5 hours ahead of you"],
    ["America/New_York", winter, "2:00 AM", "12 hours ahead of you"],
    ["Asia/Kolkata", winter, "12:30 PM", "1 hour 30 minutes ahead of you"],
    ["Asia/Kathmandu", winter, "12:45 PM", "1 hour 15 minutes ahead of you"],
    ["Asia/Singapore", winter, "3:00 PM", "1 hour behind you"],
    ["Pacific/Auckland", winter, "8:00 PM", "6 hours behind you"],
    // Still the day before.
    ["Pacific/Honolulu", winter, "9:00 PM", "17 hours ahead of you"],
  ])("in %s", (zone, instant, clock, difference) => {
    vi.stubEnv("TZ", zone)
    const ahead = minutesAhead(instant)
    expect(formatClock(visitorMinutes(14 * 60, ahead))).toBe(clock)
    expect(describeDifference(ahead)).toBe(difference)
  })

  it("is the same in Bangkok, so there is nothing to say", () => {
    vi.stubEnv("TZ", "Asia/Bangkok")
    expect(minutesAhead(winter)).toBe(0)
    expect(describeDifference(0)).toBe("")
  })
})
