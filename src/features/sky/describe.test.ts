import { describe, expect, it } from "vite-plus/test"

import { describeHour, describeLines, describeNow } from "./describe"
import { unitsFor } from "./measures"
import { day } from "./testing"

const metric = unitsFor()
const home = {
  city: "Ho Chi Minh City",
  weather: day({ chance: 0 }, (hour) => ({ temperature: 26 + hour / 3 })),
}
const newYork = {
  city: "New York",
  weather: day({ snow: true, chance: 5 }, (hour) => ({ temperature: hour / 3 - 1 })),
}

describe("the words next to a place", () => {
  it("tell the time and the weather", () => {
    expect(describeNow(845, home.weather)).toBe("2:05 PM, partly cloudy")
    expect(describeNow(845, null)).toBe("2:05 PM")
    expect(describeHour(14, home.weather)).toBe("2 PM, partly cloudy")
  })
})

describe("describeLines", () => {
  it("gives the range of the day in each place", () => {
    expect(describeLines("temperature", null, [home, newYork], metric)).toBe(
      "Temperature today: 26° to 34° in Ho Chi Minh City, −1° to 7° in New York",
    )
  })

  it("gives one hour of it", () => {
    expect(describeLines("temperature", 15, [home, newYork], unitsFor("US"))).toBe(
      "Temperature at 3 PM: 88° in Ho Chi Minh City, 39° in New York",
    )
  })

  it("doesn't repeat a value that stays the same", () => {
    expect(describeLines("rain", null, [home], metric)).toBe(
      "Chance of rain today: 0% in Ho Chi Minh City",
    )
  })
})
