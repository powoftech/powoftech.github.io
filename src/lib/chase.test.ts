import { describe, expect, it } from "vite-plus/test"

import { createChase } from "./chase"

const FRAME = 1 / 60

/** Every place on the way, one for each frame. The target can change along with the time. */
function follow(from: number, targetAt: (seconds: number) => number) {
  const step = createChase(from, 0.01)
  const places = [from]
  for (let seconds = 0; seconds < 10; seconds += FRAME) {
    const place = step(targetAt(seconds), FRAME)
    if (place === null) return places
    places.push(place)
  }
  throw new Error("It never arrives")
}

const steps = (places: readonly number[]) =>
  places.slice(1).map((place, index) => place - places[index]!)

describe("createChase", () => {
  const way = follow(0, () => 10)

  it("arrives within two to three seconds, and never turns back or goes too far", () => {
    expect(way.length * FRAME).toBeGreaterThan(1.5)
    expect(way.length * FRAME).toBeLessThan(3)
    expect(Math.min(...steps(way))).toBeGreaterThanOrEqual(0)
    expect(Math.max(...way)).toBeLessThanOrEqual(10)
  })

  it("starts and ends slowly", () => {
    const speeds = steps(way)
    const fastest = Math.max(...speeds)
    expect(speeds[0]!).toBeLessThan(fastest / 20)
    expect(speeds.at(-1)!).toBeLessThan(fastest / 20)
  })

  it("never jumps when the target changes on the way", () => {
    const turned = follow(0, (seconds) => (seconds < 0.6 ? 10 : -10))
    const speeds = steps(turned)
    const changes = speeds.slice(1).map((speed, index) => Math.abs(speed - speeds[index]!))
    expect(Math.max(...turned)).toBeLessThan(10)
    expect(turned.at(-1)).toBeCloseTo(-10, 0)
    expect(Math.max(...changes)).toBeLessThan(0.05)
  })

  it("doesn't depend on how many frames there are", () => {
    const after = (frames: number) => {
      const step = createChase(0, 0.01)
      let place: number | null = 0
      for (let frame = 0; frame < frames; frame++) place = step(10, 1 / frames)
      return place
    }
    expect(after(30)).toBeCloseTo(after(120)!, 0)
  })
})
