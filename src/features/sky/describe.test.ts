import { describe, expect, it } from "vite-plus/test"

import { describeMoment, describeSliderValue } from "./describe"
import type { Moment } from "./describe"
import { formatClock, instantAt, minutesIntoDay } from "./time"
import { clearSky } from "./weather"

const moment = (overrides: Partial<Moment> = {}): Moment => ({
  minutes: 845,
  tense: "now",
  sunrise: 371,
  sunset: 1062,
  conditions: { cloud: 1, rain: 0.5, description: "raining" },
  ahead: 0,
  ...overrides,
})

describe("describeMoment", () => {
  it.each([
    [moment(), "It’s 2:05 PM and raining in Ho Chi Minh City."],
    [moment({ conditions: clearSky }), "It’s 2:05 PM in Ho Chi Minh City."],
    [moment({ ahead: 360 }), "It’s 2:05 PM and raining in Ho Chi Minh City, 6 hours ahead of you."],
    [moment({ tense: "past" }), "At 2:05 PM it was raining in Ho Chi Minh City."],
    [moment({ tense: "future" }), "At 2:05 PM it should be raining in Ho Chi Minh City."],
    [moment({ tense: "past", conditions: clearSky }), "2:05 PM in Ho Chi Minh City."],
    [moment({ tense: "past", minutes: 370 }), "The sun rose at 6:11 AM in Ho Chi Minh City."],
    [moment({ tense: "future", minutes: 1060 }), "The sun sets at 5:42 PM in Ho Chi Minh City."],
  ])("writes %#", (input, expected) => {
    expect(describeMoment(input)).toBe(expected)
  })

  it("gives the slider a short spoken value", () => {
    expect(describeSliderValue(moment())).toBe("2:05 PM, raining")
    expect(describeSliderValue(moment({ conditions: clearSky }))).toBe("2:05 PM")
    expect(describeSliderValue(moment({ ahead: 360 }))).toBe("2:05 PM, raining, 8:05 AM for you")
  })
})

describe("city time", () => {
  it("does not depend on the visitor's time zone", () => {
    const instant = Date.parse("2026-12-31T17:30:00Z")
    expect(minutesIntoDay(instant)).toBe(30)
    expect(instantAt(instant, 60)).toBe(Date.parse("2026-12-31T18:00:00Z"))
  })

  it("formats midnight and noon as 12", () => {
    expect(formatClock(0)).toBe("12:00 AM")
    expect(formatClock(720)).toBe("12:00 PM")
    expect(formatClock(1439.9)).toBe("11:59 PM")
  })
})
