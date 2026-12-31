import { describe, expect, it } from "vite-plus/test"

import { smoothPath } from "./smoothPath"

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
