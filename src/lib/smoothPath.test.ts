import { describe, expect, it } from "vite-plus/test"

import { heightOnPath, smoothPath } from "./smoothPath"
import type { Point } from "./smoothPath"

describe("smoothPath", () => {
  it("goes through every point", () => {
    expect(
      smoothPath([
        [0, 0],
        [3, 3],
        [6, 0],
      ]),
    ).toBe("M0 0C1 1 2 3 3 3C4 3 5 1 6 0")
  })

  it("stays flat where the values do", () => {
    expect(
      smoothPath([
        [0, 5],
        [3, 5],
        [6, 5],
        [9, 0],
      ]),
    ).toContain("C1 5 2 5 3 5C4 5 5 5 6 5")
  })
})

describe("heightOnPath", () => {
  const points: readonly Point[] = [
    [0, 0],
    [3, 3],
    [6, 0],
    [9, 0],
    [12, 9],
  ]

  it("goes through every point", () => {
    for (const [x, y] of points) expect(heightOnPath(points, x)).toBeCloseTo(y)
  })

  it("is where the path is in between", () => {
    // The handles are at the same third as in the path: "C1 1 2 3 3 3".
    expect(heightOnPath(points, 1.5)).toBeCloseTo((0 + 3 * 1 + 3 * 3 + 3) / 8)
    expect(heightOnPath(points, 7)).toBe(0)
  })

  it("never jumps from one place to the next", () => {
    const heights = Array.from({ length: 121 }, (_, index) => heightOnPath(points, index / 10))
    const steps = heights.slice(1).map((height, index) => Math.abs(height - heights[index]!))
    expect(Math.max(...steps)).toBeLessThan(0.5)
  })

  it("stays at its ends beyond them", () => {
    expect(heightOnPath(points, -5)).toBe(0)
    expect(heightOnPath(points, 50)).toBe(9)
  })
})
