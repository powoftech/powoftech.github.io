import { describe, expect, it } from "vite-plus/test"

import { describeHour, describeLines, describeNow } from "./describe"
import { unitsFor } from "./measures"
import type { MeasureName } from "./measures"
import { forecast, home as city, instantAt, newYork as elsewhere } from "./testing"

const metric = unitsFor()
const nothing = { measure: null, units: metric }
const now = instantAt("2027-01-01", "14:05")
const at = (time: string) => instantAt("2027-01-01", time)
const home = {
  place: city,
  weather: forecast({ chance: 0 }, (hour) => ({ temperature: 26 + hour / 3 })),
}
const newYork = {
  place: elsewhere,
  weather: forecast(
    { snow: true, chance: 5 },
    (hour) => ({ temperature: hour / 3 - 1 }),
    elsewhere,
  ),
}

describe("the words next to a place", () => {
  it("tell the time and the weather", () => {
    expect(describeNow(home, now, nothing)).toBe("2:05 PM, partly cloudy")
    expect(describeNow({ place: city, weather: null }, now, nothing)).toBe("2:05 PM")
    expect(describeHour(home, at("15:00"), nothing)).toBe("3 PM, partly cloudy")
    expect(describeHour(newYork, at("15:00"), nothing)).toBe("3 AM, partly cloudy")
  })

  it("say what a number means while it is open, if it has a meaning", () => {
    const here = { place: city, weather: forecast({ uv: 7, air: { us: 120, european: 65 } }) }
    const openNow = (measure: MeasureName, units = metric) =>
      describeNow(here, now, { measure, units })
    expect(openNow("uv")).toBe("2:05 PM, high UV")
    expect(openNow("air")).toBe("2:05 PM, air unhealthy for some")
    expect(openNow("air", unitsFor("DE"))).toBe("2:05 PM, poor air")
    expect(openNow("temperature")).toBe("2:05 PM, partly cloudy")
    expect(describeHour(here, at("15:00"), { measure: "uv", units: metric })).toBe("3 PM, high UV")
  })

  it("go back to the weather when the number is unknown", () => {
    const focus = { measure: "air", units: metric } as const
    const here = { place: city, weather: forecast({ air: null }) }
    expect(describeNow(here, now, focus)).toBe("2:05 PM, partly cloudy")
  })
})

describe("describeLines", () => {
  const today = { now, chosen: null }
  const evening = { now, chosen: at("21:00") }

  it("gives the range of the day in each place", () => {
    expect(describeLines("temperature", today, [home, newYork], metric)).toBe(
      "Temperature today: 26° to 34° in Ho Chi Minh City, −1° to 7° in New York",
    )
  })

  it("gives one moment of it, which is another hour in each place", () => {
    expect(describeLines("temperature", evening, [home, newYork], unitsFor("US"))).toBe(
      "Temperature: 91° at 9 PM in Ho Chi Minh City, 36° at 9 AM in New York",
    )
  })

  it("doesn't repeat a value that stays the same", () => {
    expect(describeLines("rain", today, [home], metric)).toBe(
      "Chance of rain today: 0% in Ho Chi Minh City",
    )
  })

  it("leaves out a city without a line", () => {
    const unknown = { place: elsewhere, weather: forecast({ air: null }, undefined, elsewhere) }
    expect(describeLines("air", today, [home, unknown], metric)).toBe(
      "Air quality index today: 42 in Ho Chi Minh City",
    )
    expect(describeLines("air", evening, [unknown], metric)).toBe("")
    expect(describeLines("air", today, [{ place: city, weather: null }], metric)).toBe("")
  })
})
