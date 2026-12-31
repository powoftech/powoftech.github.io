import { describe, expect, it } from "vite-plus/test"

import { moonAt, siderealTime, sunAt, sunTimes } from "./astronomy"
import { berlin, home, instantAt, sydney, tromso } from "./testing"

const clock = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number) as [number, number]
  return hours * 60 + minutes
}

describe("the sun", () => {
  // Published by the US Naval Observatory for each place. The first four are for the city.
  it.each([
    [home, "2027-01-01", "06:11", "17:42"],
    [home, "2027-03-20", "05:58", "18:04"],
    [home, "2027-06-21", "05:32", "18:18"],
    [home, "2027-09-23", "05:42", "17:49"],
    [berlin, "2027-01-01", "08:17", "16:03"],
    [sydney, "2027-01-01", "05:47", "20:09"],
  ])("rises and sets as published, %#", (place, date, sunrise, sunset) => {
    const times = sunTimes(instantAt(date, 720, place), place)!
    expect(Math.abs(times.sunrise - clock(sunrise))).toBeLessThanOrEqual(2)
    expect(Math.abs(times.sunset - clock(sunset))).toBeLessThanOrEqual(2)
  })

  it.each([
    ["stays down in January", "2027-01-01", -1],
    ["stays up in June", "2027-06-21", 1],
  ])("%s in Tromsø", (_, date, side) => {
    expect(sunTimes(instantAt(date, 720, tromso), tromso)).toBeNull()
    for (const time of ["00:00", "06:00", "12:00", "18:00"]) {
      expect(Math.sign(sunAt(instantAt(date, time, tromso), tromso).altitude)).toBe(side)
    }
  })

  it("has the same times at any time of the day", () => {
    for (const place of [home, berlin, sydney]) {
      const times = sunTimes(instantAt("2027-04-18", 720, place), place)
      expect(sunTimes(instantAt("2027-04-18", 1, place), place)).toEqual(times)
      expect(sunTimes(instantAt("2027-04-18", 1439, place), place)).toEqual(times)
    }
  })

  it("rises before noon and sinks after it", () => {
    expect(sunAt(instantAt("2027-01-01", "09:00"), home).rising).toBe(true)
    expect(sunAt(instantAt("2027-01-01", "15:00"), home).rising).toBe(false)
    expect(sunAt(instantAt("2027-01-01", 0), home).altitude).toBeLessThan(-60)
  })
})

describe("the moon over the city", () => {
  it("is on the horizon in the east at the published moonrise", () => {
    const moon = moonAt(instantAt("2027-06-21", "20:13"), home)
    expect(Math.abs(moon.altitude)).toBeLessThan(1.5)
    expect(moon.hourAngle).toBeLessThan(-70)
    expect(moon.fraction).toBeGreaterThan(0.93)
  })

  it("crosses the meridian at the published transit", () => {
    const moon = moonAt(instantAt("2027-01-01", "06:35"), home)
    expect(Math.abs(moon.hourAngle)).toBeLessThan(1)
    expect(moon.fraction).toBeCloseTo(0.36, 1)
  })
})

describe("siderealTime", () => {
  it("matches Greenwich sidereal time at J2000 plus the longitude", () => {
    const j2000 = Date.UTC(2000, 0, 1, 12)
    expect(siderealTime(j2000, home)).toBeCloseTo((280.4606 + 106.7009) % 360, 2)
    expect(siderealTime(j2000, berlin)).toBeCloseTo(280.4606 + 13.4, 2)
  })
})
