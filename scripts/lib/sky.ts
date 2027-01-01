import type { Page } from "@playwright/test"

export type Side = "home" | "visitor"

/** Waits until it is clear how many skies there are, and until they have stopped moving. */
export async function skiesSettle(page: Page) {
  await page.locator(":root[data-skies]").waitFor()
  await page.waitForFunction(
    () => document.querySelector(".sky-hero")!.getAnimations().length === 0,
  )
}
export const pane = (page: Page, side: Side) => page.locator(`.sky-pane[data-side="${side}"]`)
export const numbers = (page: Page, side: Side) => pane(page, side).getByRole("button")
export const number = (page: Page, side: Side, name: string) =>
  pane(page, side).getByRole("button", { name })
export const words = (page: Page, side: Side) =>
  pane(page, side).locator(".place-weather").innerText()
export const seam = (page: Page) =>
  page
    .locator(".sky-hero")
    .evaluate((hero) => Number(getComputedStyle(hero).getPropertyValue("--seam")))
export const seamReaches = (page: Page, value: number) =>
  page.waitForFunction(
    (wanted) => {
      const style = getComputedStyle(document.querySelector(".sky-hero")!)
      return Math.abs(Number(style.getPropertyValue("--seam")) - wanted) < 0.001
    },
    value,
    { timeout: 4000 },
  )

/** Where an hour is on the line of the day, in pixels from the left and the top of the screen. */
export async function placeOfHour(page: Page, side: Side, hour: number) {
  const line = (await pane(page, side).locator(".day-line").boundingBox())!
  // Midnight is at 7% of the width, and 11 PM at 93%.
  return { x: line.x + line.width * (0.07 + (0.86 * hour) / 23), y: line.y + line.height / 2 }
}
/** What the labels on the lines say, the city's first. */
export const labels = (page: Page) => page.locator(".day-marker__label").allInnerTexts()
