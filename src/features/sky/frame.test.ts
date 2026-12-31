import { expect, it } from "vite-plus/test"

import { profile } from "../../content/profile"
import { createFrame, skyVariables } from "./frame"

const starlight = (time: string, cloud: number) => {
  const frame = createFrame(Date.parse(`2027-01-01T${time}+07:00`), profile.location, cloud, "dark")
  return Number(skyVariables(frame)["--starlight"])
}

it("shows the stars on a clear night only", () => {
  expect(starlight("22:00", 0)).toBe(1)
  expect(starlight("22:00", 0.75)).toBe(0.25)
  expect(starlight("22:00", 1)).toBe(0)
  expect(starlight("12:00", 0)).toBe(0)
})
