import { mkdir } from "node:fs/promises"

import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"

import { launch, openSite, runAll } from "./lib/browser.ts"
import type { Weather } from "./lib/browser.ts"

const email = "phuong@powoftech.me"
const widths = [320, 375, 768, 1024, 1440]
const schemes = ["light", "dark"] as const
const moments: { time: string; weather: Weather }[] = [
  { time: "03:00", weather: "clear" },
  { time: "06:12", weather: "partlyCloudy" },
  { time: "12:00", weather: "failure" },
  { time: "17:40", weather: "rain" },
  { time: "21:00", weather: "failure" },
]

/** Large screens, small laptops, a tablet, and phones with their toolbars showing. */
const screens: [width: number, height: number][] = [
  [1920, 1080],
  [1440, 900],
  [1280, 720],
  [1366, 633],
  [768, 1024],
  [390, 844],
  [390, 664],
  [360, 640],
  [375, 553],
]

const browser = await launch()
const started = Date.now()
let passed = 0
let failed = 0

function check(label: string, condition: boolean, details = "") {
  if (condition) passed++
  else {
    failed++
    console.error(`FAIL ${label}${details ? `: ${details}` : ""}`)
  }
}

async function auditAccessibility(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze()
  const details = violations.flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id} at ${node.target.join(" ")}`),
  )
  check(`accessibility, ${label}`, violations.length === 0, details.join("; "))
}

const sentence = (page: Page) => page.locator(".sky-hero__sentence").innerText()
const slider = (page: Page) => page.getByRole("slider", { name: "Time of day" })
const lefts = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluateAll((items) => new Set(items.map((item) => item.getBoundingClientRect().left)).size)

/** Layout, wording and accessibility at one width, appearance, time and weather. */
async function auditMoment(
  width: number,
  colorScheme: "light" | "dark",
  { time, weather }: (typeof moments)[number],
) {
  const label = `${width}px ${colorScheme} ${time} ${weather}`
  const { page, errors, close } = await openSite(
    browser,
    { time, weather },
    { viewport: { width, height: 900 }, colorScheme, reducedMotion: "reduce" },
  )
  await page.locator(".sky-canvas[data-ready]").waitFor()
  if (weather !== "failure")
    await page.getByText(/ and (clear|partly cloudy|raining) in /).waitFor()

  const text = await sentence(page)
  check(`sentence, ${label}`, text.startsWith("It’s") && text.endsWith("Ho Chi Minh City."), text)
  check(`unknown weather is left out, ${label}`, weather !== "failure" || !text.includes(" and "))

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  check(`no sideways scrolling, ${label}`, !overflow)

  const nameFits = await page.locator("h1").evaluate((heading) => {
    const range = document.createRange()
    range.selectNodeContents(heading)
    const { left, right, height } = range.getBoundingClientRect()
    const lineHeight = Number.parseFloat(getComputedStyle(heading).fontSize)
    return left >= 0 && right <= innerWidth && height < lineHeight * 1.8
  })
  check(`name fits on one line, ${label}`, nameFits)
  check(`five contact rows, ${label}`, (await page.locator(".contact-row__link").count()) === 5)
  check(`names line up, ${label}`, (await lefts(page, ".contact-row__name")) === 1)
  check(`values line up, ${label}`, (await lefts(page, ".contact-row__value")) === 1)

  await auditAccessibility(page, label)
  check(`no errors, ${label}`, errors.length === 0, errors.join("; "))
  if (width === 375 || width === 1440) {
    await page.screenshot({
      path: `artifacts/${width}-${colorScheme}-${time.replace(":", "")}.png`,
      fullPage: true,
    })
  }
  await close()
}

async function auditScrubbing() {
  const { page, errors, close } = await openSite(
    browser,
    { time: "14:00", weather: "rain" },
    { viewport: { width: 1280, height: 800 } },
  )
  await page.getByText("and raining in").waitFor()

  const sun = (await page.locator(".day-scrubber__sun").boundingBox())!
  const target = 420
  await page.mouse.move(sun.x + sun.width / 2, sun.y + sun.height / 2)
  await page.mouse.down()
  await page.mouse.move(700, 300, { steps: 5 })
  await page.mouse.move(target, 320, { steps: 5 })
  await page.mouse.up()
  const moved = (await page.locator(".day-scrubber__sun").boundingBox())!
  const distance = Math.abs(moved.x + moved.width / 2 - target)
  check("the sun stays under the pointer", distance <= 8, `${distance.toFixed(1)}px away`)
  const dragged = await sentence(page)
  check("dragging changes the time", /^At \d+:\d0 AM it was raining/.test(dragged), dragged)

  const back = page.getByRole("button", { name: "Back to now" })
  await auditAccessibility(page, "while scrubbing")
  await back.click()
  await page.getByText(/^It’s 2:0\d PM/).waitFor({ timeout: 5000 })
  check("back to now returns to the present", (await back.count()) === 0)
  check(
    "focus moves to the sun afterwards",
    await slider(page).evaluate((element) => element === document.activeElement),
  )

  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")
  const spoken = await slider(page).getAttribute("aria-valuetext")
  check("arrow keys move ten minutes", spoken === "2:20 PM, raining", spoken ?? "")
  const forecast = await sentence(page)
  check("later times are a forecast", forecast.includes("it should be raining"), forecast)
  await page.keyboard.press("Escape")
  await page.getByText(/^It’s 2:0\d PM/).waitFor({ timeout: 5000 })
  check("escape returns to the present", (await back.count()) === 0)
  check("no errors while scrubbing", errors.length === 0, errors.join("; "))
  await close()
}

async function auditReducedMotion() {
  const { page, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear" },
    { viewport: { width: 1024, height: 800 }, reducedMotion: "reduce" },
  )
  await page.locator(".sky-canvas[data-ready]").waitFor()
  await slider(page).press("Home")
  check("scrubbing works with reduced motion", (await sentence(page)).startsWith("At 12:00 AM"))
  await page.getByRole("button", { name: "Back to now" }).click()
  check("return is instant with reduced motion", (await sentence(page)).startsWith("It’s 2:"))
  await close()
}

async function auditNavigation() {
  const { page, close } = await openSite(
    browser,
    { time: "03:00", weather: "clear" },
    { viewport: { width: 375, height: 560 }, colorScheme: "light", reducedMotion: "reduce" },
  )
  const bar = page.locator(".top-bar")
  check("nothing floats over the sky at the top", !(await bar.isVisible()))

  await page.keyboard.press("Tab")
  check(
    "the skip link comes first",
    (await page.evaluate(() => document.activeElement?.textContent)) === "Skip to contact links",
  )
  await page.keyboard.press("Enter")
  await bar.waitFor()
  check(
    "the skip link leads to the list",
    (await page.evaluate(() => document.activeElement?.id)) === "connect",
  )
  await page.evaluate(() =>
    scrollBy(0, document.querySelector(".sheet")!.getBoundingClientRect().top - 44),
  )
  await page.locator('.top-bar[data-shown][data-over="sky"]').waitFor()
  await auditAccessibility(page, "with the name floating where sky and list meet")
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await page.locator('.top-bar[data-shown][data-over="sheet"]').waitFor()
  await auditAccessibility(page, "with the name floating over the list")
  await page.getByRole("link", { name: "Phuong Dang, back to top" }).click()
  await bar.waitFor({ state: "hidden" })
  check("the name in the bar returns to the top", (await page.evaluate(() => scrollY)) === 0)
  await close()
}

/** The edge of the sheet leads to the list, and rises once to point that out. */
async function auditSheet() {
  const moment = { time: "12:00", weather: "clear" } as const
  const viewport = { width: 1440, height: 900 }

  const still = await openSite(browser, moment, { viewport, reducedMotion: "reduce" })
  const handle = still.page.getByRole("link", { name: "Go to contact links" })
  const lastRowShows = () =>
    still.page
      .locator(".contact-row")
      .last()
      .evaluate((row) => row.getBoundingClientRect().bottom <= innerHeight)
  check("the list starts out below the screen", !(await lastRowShows()))
  // Far from the bar, to prove that the whole edge can be pressed.
  await still.page.mouse.click(200, viewport.height - 12)
  await still.page.locator(".sheet[data-waiting]").waitFor()
  check("pressing the edge of the sheet shows the list", await lastRowShows())
  await still.page.evaluate(() => scrollTo(0, 0))
  await still.page.locator(".sheet:not([data-waiting])").waitFor()
  await handle.press("Enter")
  await still.page.locator(".sheet[data-waiting]").waitFor()
  check("the handle works from the keyboard", await lastRowShows())
  check(
    "the handle hands focus to the list",
    (await still.page.evaluate(() => document.activeElement?.id)) === "connect",
  )
  check(
    "the sheet stays still with reduced motion",
    await still.page.locator(".sheet").evaluate((sheet) => sheet.getAnimations().length === 0),
  )
  await still.close()

  const moving = await openSite(browser, moment, { viewport })
  const sheet = moving.page.locator(".sheet")
  const rise = () => sheet.evaluate((element) => element.getAnimations().at(0)?.playState ?? "over")
  check("the sheet is about to rise", (await rise()) === "running")
  await moving.page.evaluate(() => scrollTo({ top: 1000, behavior: "instant" }))
  await moving.page.locator(".sheet[data-waiting]").waitFor()
  check("the rise waits while the sky is out of view", (await rise()) === "paused")
  await moving.page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
  await moving.page.locator(".sheet:not([data-waiting])").waitFor()
  const highest = await sheet.evaluate(async (element) => {
    let top = 0
    while (element.getAnimations().length > 0) {
      top = Math.min(
        top,
        Number.parseFloat(getComputedStyle(element).translate.split(" ")[1] ?? "0"),
      )
      await new Promise(requestAnimationFrame)
    }
    return top
  })
  check("the sheet rises a little", highest <= -8 && highest >= -12, `${highest}px`)
  await moving.page.evaluate(() => scrollTo({ top: 1000, behavior: "instant" }))
  await moving.page.locator(".sheet[data-waiting]").waitFor()
  await moving.page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
  await moving.page.locator(".sheet:not([data-waiting])").waitFor()
  check("the sheet rises only once", (await rise()) === "over")
  await moving.close()
}

/** The sky fills the screen down to the edge of the sheet, and the sun never sets behind the name. */
async function auditFirstScreen(width: number, height: number) {
  const label = `${width}x${height}`
  const { page, close } = await openSite(
    browser,
    { time: "18:00", weather: "clear" },
    { viewport: { width, height }, reducedMotion: "reduce" },
  )
  await page.getByText(" and clear in ").waitFor()
  const { peek, title, hint, gap, beside } = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    const heading = document.querySelector("h1")!
    const text = document.createRange()
    text.selectNodeContents(heading)
    const [name, sun] = [text.getBoundingClientRect(), box(".day-scrubber__sun")]
    const letters = heading.getBoundingClientRect().top
    const aboveLetters = Number.parseFloat(getComputedStyle(heading).fontSize) * 0.12
    return {
      peek: innerHeight - box(".sheet").top,
      title: box("#connect").top - innerHeight,
      hint: box(".sheet").top - box(".sky-hero__action > *").bottom,
      gap: letters + aboveLetters - sun.bottom,
      beside: sun.left > name.right || sun.right < name.left,
    }
  })
  check(`the edge of the sheet shows, ${label}`, Math.round(peek) === 40, `${Math.round(peek)}px`)
  check(`the title is not cut in half, ${label}`, title >= 0, `${Math.round(title)}px`)
  check(`the rise stays clear of the hint, ${label}`, hint >= 12, `${Math.round(hint)}px`)
  check(`the sun stays clear of the name, ${label}`, beside || gap >= 0, `${Math.round(gap)}px`)

  await page.getByRole("link", { name: "Go to contact links" }).click()
  await page.locator(".sheet[data-waiting]").waitFor()
  const name = (await page.locator("h1").boundingBox())!
  const whole = name.y >= 0 || name.y + name.height <= 0
  check(`the name is not cut in half at the list, ${label}`, whole, `${Math.round(name.y)}px`)
  // Wait for the bar to settle, then only one of the two may be left.
  await page.waitForTimeout(400)
  const [barShows, handleShows] = await Promise.all(
    [".top-bar", ".sheet-handle"].map((selector) => page.locator(selector).isVisible()),
  )
  check(`the handle gives way to the name in the bar, ${label}`, barShows !== handleShows)
  await close()
}

const pageColors = (page: Page) =>
  page.evaluate(() => {
    const color = (selector: string, property: "color" | "backgroundColor") =>
      getComputedStyle(document.querySelector(selector)!)[property]
    return [
      color("body", "backgroundColor"),
      color(".contact-row__icon", "color"),
      color(".copy-button", "backgroundColor"),
    ]
  })

async function auditColors() {
  const { page, close } = await openSite(
    browser,
    { time: "12:00", weather: "clear" },
    { viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" },
  )
  await page.getByText(" and clear in ").waitFor()
  const atNoon = await pageColors(page)
  await slider(page).press("Home")
  await page.getByText(/^At 12:00 AM/).waitFor()
  await page.waitForTimeout(400)
  const atMidnight = await pageColors(page)
  check(
    "the whole page follows the sky",
    atNoon.every((color, index) => color !== atMidnight[index]),
    `${atNoon.join(" ")} then ${atMidnight.join(" ")}`,
  )

  const separatorOpacity = (row: number) =>
    page
      .locator(".contact-row")
      .nth(row)
      .evaluate((element) => getComputedStyle(element, "::before").opacity)
  await page.locator(".contact-row__name").nth(2).hover()
  await page.waitForTimeout(400)
  check(
    "separators step aside for a highlighted row",
    (await Promise.all([1, 2, 3, 4].map(separatorOpacity))).join() === "1,0,0,1",
  )
  check(
    "the arrow of a highlighted row lets the pointer through to the link",
    await page
      .locator(".contact-row")
      .nth(2)
      .evaluate((row) => {
        const arrow = row.querySelector(".contact-row__trailing > svg")!.getBoundingClientRect()
        const target = document.elementFromPoint(
          arrow.x + arrow.width / 2,
          arrow.y + arrow.height / 2,
        )
        return target === row.querySelector("a")
      }),
  )
  await auditAccessibility(page, "with a row highlighted at midnight")
  await close()
}

async function auditCopying() {
  const { page, close } = await openSite(
    browser,
    { time: "09:00", weather: "clear" },
    { viewport: { width: 375, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] },
  )
  const status = page.getByRole("status")
  await page.getByRole("button", { name: "Copy email address" }).click()
  await status.getByText("Email address copied.").waitFor()
  check(
    "copying puts the address on the clipboard",
    (await page.evaluate(() => navigator.clipboard.readText())) === email,
  )
  await auditAccessibility(page, "after copying")

  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("Permission denied")) },
    })
  })
  // Not by its label, which may or may not have changed back from "Copied" by now.
  await page.locator(".copy-button").click()
  await status.getByText("The browser blocked copying").waitFor()
  check(
    "a failed copy offers another try",
    (await page.getByRole("button", { name: "Try again" }).count()) === 1,
  )
  await close()
}

async function auditWithoutScripts() {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(process.env.AUDIT_URL ?? "http://127.0.0.1:4173")
  check("name shows without scripts", await page.locator("h1").isVisible())
  check("city shows without scripts", (await sentence(page)) === "Ho Chi Minh City, Vietnam")
  const links = await page
    .locator(".contact-row__link")
    .evaluateAll((items) => items.map((item) => item.getAttribute("href")))
  check(
    "every contact link works without scripts",
    links.length === 5 && links[0] === `mailto:${email}`,
    links.join(", "),
  )
  await context.close()
}

/** Run both parts, or name one: `vp run audit:browser flows`. */
const parts = {
  flows: [
    auditScrubbing,
    auditReducedMotion,
    auditNavigation,
    auditSheet,
    auditColors,
    auditCopying,
    auditWithoutScripts,
    ...screens.map((screen) => () => auditFirstScreen(...screen)),
  ],
  moments: widths.flatMap((width) =>
    schemes.flatMap((scheme) => moments.map((moment) => () => auditMoment(width, scheme, moment))),
  ),
}
const chosen = Object.keys(parts).filter(
  (part) => process.argv[2] === part,
) as (keyof typeof parts)[]
const jobs = (chosen.length ? chosen : (["flows", "moments"] as const)).flatMap(
  (part) => parts[part],
)

try {
  await mkdir("artifacts", { recursive: true })
  await runAll(jobs, (error) =>
    check("ran to the end", false, error instanceof Error ? error.message.slice(0, 400) : ""),
  )
} finally {
  await browser.close()
}

console.log(`${passed} passed, ${failed} failed in ${Math.round((Date.now() - started) / 1000)}s`)
if (failed) process.exitCode = 1
