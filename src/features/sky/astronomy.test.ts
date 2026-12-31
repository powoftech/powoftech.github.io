import { describe, expect, it } from "vite-plus/test"

import { moonAt, siderealTime, sunAt, sunTimes } from "./astronomy"
import { instantAt } from "./time"

const localNoon = (date: string) => Date.parse(`${date}T12:00:00+07:00`)
const clock = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number) as [number, number]
  return hours * 60 + minutes
}

describe("sun over Ho Chi Minh City", () => {
  // Published by the US Naval Observatory for 10.7769° N, 106.7009° E, UTC+7.
  it.each([
    ["2027-01-01", "06:11", "17:42"],
    ["2027-03-20", "05:58", "18:04"],
    ["2027-06-21", "05:32", "18:18"],
    ["2027-09-23", "05:42", "17:49"],
  ])("matches published sunrise and sunset on %s", (date, sunrise, sunset) => {
    const times = sunTimes(localNoon(date))
    expect(Math.abs(times.sunrise - clock(sunrise))).toBeLessThanOrEqual(2)
    expect(Math.abs(times.sunset - clock(sunset))).toBeLessThanOrEqual(2)
  })

  it("rises before noon and sinks after it", () => {
    const noon = localNoon("2027-01-01")
    expect(sunAt(instantAt(noon, clock("09:00")))).toMatchObject({ rising: true })
    expect(sunAt(instantAt(noon, clock("15:00")))).toMatchObject({ rising: false })
    expect(sunAt(instantAt(noon, 0)).altitude).toBeLessThan(-60)
  })
})

describe("moon over Ho Chi Minh City", () => {
  it("is on the horizon in the east at the published moonrise", () => {
    const moon = moonAt(instantAt(localNoon("2027-06-21"), clock("20:13")))
    expect(Math.abs(moon.altitude)).toBeLessThan(1.5)
    expect(moon.hourAngle).toBeLessThan(-70)
    expect(moon.fraction).toBeGreaterThan(0.93)
  })

  it("crosses the meridian at the published transit", () => {
    const moon = moonAt(instantAt(localNoon("2027-01-01"), clock("06:35")))
    expect(Math.abs(moon.hourAngle)).toBeLessThan(1)
    expect(moon.fraction).toBeCloseTo(0.36, 1)
  })
})

describe("siderealTime", () => {
  it("matches Greenwich sidereal time at J2000 plus the city's longitude", () => {
    expect(siderealTime(Date.UTC(2000, 0, 1, 12))).toBeCloseTo((280.4606 + 106.7009) % 360, 2)
  })
})
