import { mkdir } from "node:fs/promises"

import AxeBuilder from "@axe-core/playwright"
import { devices } from "@playwright/test"
import type { Page } from "@playwright/test"

import { launch, openSite, runAll } from "./lib/browser.ts"
import type { Weather } from "./lib/browser.ts"
import { inspectText } from "./lib/pixels.ts"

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
/** Waits until the sun has risen into place, so that it can be measured and grabbed. */
const openingEnds = (page: Page) =>
  page.waitForFunction(
    () =>
      document.documentElement.dataset.opening !== "travel" &&
      document.querySelector(".sky-hero__sky")!.getAnimations().length === 0,
  )
/** Follows the opening through its CSS variables. */
const opening = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    return { kind: root.dataset.opening, sun: Number(root.style.getPropertyValue("--sun-x")) }
  })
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

  const lines = await page.locator("h1").evaluate((heading) => {
    const text = document.createRange()
    text.selectNodeContents(heading)
    return new Set([...text.getClientRects()].map(({ top }) => top)).size
  })
  const upright = width / 900 <= 0.8
  check(
    `the name takes ${upright ? "two lines" : "one line"}, ${label}`,
    lines === (upright ? 2 : 1),
  )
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
  await openingEnds(page)

  const sun = (await page.locator(".sun").boundingBox())!
  const target = 420
  await page.mouse.move(sun.x + sun.width / 2, sun.y + sun.height / 2)
  await page.mouse.down()
  await page.mouse.move(700, 300, { steps: 5 })
  await page.mouse.move(target, 320, { steps: 5 })
  await page.mouse.up()
  const moved = (await page.locator(".sun").boundingBox())!
  const distance = Math.abs(moved.x + moved.width / 2 - target)
  check("the sun stays under the pointer", distance <= 8, `${distance.toFixed(1)}px away`)
  const dragged = await sentence(page)
  check("dragging changes the time", /^At \d+:\d\d AM it was raining/.test(dragged), dragged)

  const back = page.getByRole("button", { name: "Back to now" })
  await auditAccessibility(page, "while scrubbing")
  // The build once dropped it for every browser but Safari.
  const glass = await back.evaluate((button) => getComputedStyle(button).backdropFilter)
  check("the button is made of glass", glass.includes("blur"), glass)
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
  await page.keyboard.press("PageDown")
  await page.keyboard.press("ArrowLeft")
  const earlier = await slider(page).getAttribute("aria-valuetext")
  check("page keys move an hour", earlier === "1:10 PM, raining", earlier ?? "")
  await page.keyboard.press("End")
  const last = await slider(page).getAttribute("aria-valuetext")
  check("the end key goes to the end of the day", last === "11:50 PM, raining", last ?? "")
  await page.keyboard.press("Escape")
  await page.getByText(/^It’s 2:0\d PM/).waitFor({ timeout: 5000 })
  check("escape returns to the present", (await back.count()) === 0)
  check("no errors while scrubbing", errors.length === 0, errors.join("; "))
  await close()
}

/** At night the sun is a small ring below the horizon, further down the taller the screen. */
async function auditNightDrag(width: number, height: number) {
  const { page, close } = await openSite(
    browser,
    { time: "02:00", weather: "clear" },
    { viewport: { width, height }, reducedMotion: "reduce" },
  )
  await page.getByText(" and clear in ").waitFor()
  const ring = (await page.locator(".sun").boundingBox())!
  // By its lowest part, where it is closest to the edge of the slider.
  await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height - 2)
  await page.mouse.down()
  await page.mouse.move(width / 2, height / 3, { steps: 5 })
  await page.mouse.up()
  const dragged = await sentence(page)
  check(
    `the sun can be picked up at night, ${width}x${height}`,
    dragged.startsWith("At 11:5"),
    dragged,
  )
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
  const back = page.getByRole("link", { name: "Phuong Dang, back to top" })
  check("there is no way back at the top", (await back.count()) === 0)

  await page.keyboard.press("Tab")
  check(
    "the skip link comes first",
    (await page.evaluate(() => document.activeElement?.textContent)) === "Skip to contact links",
  )
  await page.keyboard.press("Enter")
  await back.waitFor()
  check(
    "the skip link leads to the list",
    (await page.evaluate(() => document.activeElement?.id)) === "connect",
  )
  await auditAccessibility(page, "with the name on the sheet")
  await back.click()
  await page.getByRole("link", { name: "Go to contact links" }).waitFor()
  check("the name on the sheet returns to the top", (await page.evaluate(() => scrollY)) === 0)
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
  check("the rise goes on back at the top", (await rise()) === "running")
  // Steps through it by hand, so that a busy computer can't miss the highest point.
  const highest = await sheet.evaluate((element) => {
    const [animation] = element.getAnimations()
    const { delay, endTime } = animation!.effect!.getComputedTiming()
    let top = 0
    for (let time = delay!; time < Number(endTime); time += 20) {
      animation!.currentTime = time
      top = Math.min(
        top,
        Number.parseFloat(getComputedStyle(element).translate.split(" ")[1] ?? "0"),
      )
    }
    animation!.finish()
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

/** Scrolls from the sky to the list, and reports whether the small name ever covers the words. */
const nameCoversWords = (page: Page) =>
  page.evaluate(async () => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    let covered = false
    for (let top = 0; top <= document.documentElement.scrollHeight - innerHeight; top += 30) {
      scrollTo(0, top)
      // Two frames, so that the page has noticed where it is.
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      const words = box(".sky-hero__row > :last-child")
      const [name, row] = [box(".sheet-handle__title"), box(".sky-hero__sentence")]
      covered ||= name.top < Math.max(words.bottom, row.bottom)
    }
    scrollTo(0, 0)
    return covered
  })

/** The sky fills the screen down to the edge of the sheet, and the name spans it from side to side. */
async function auditFirstScreen(width: number, height: number) {
  const label = `${width}x${height}`
  const { page, close } = await openSite(
    browser,
    // The longest sentence there is.
    { time: "12:50", weather: "partlyCloudy" },
    { viewport: { width, height }, timezoneId: "Asia/Kolkata", reducedMotion: "reduce" },
  )
  await page.getByText(" and partly cloudy in ").waitFor()
  const measure = () =>
    page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const [sheet, sun, side] = [
        box(".sheet"),
        box(".sun"),
        box(".sky-hero__hint, .sky-hero__return"),
      ]
      const sentence = document.createRange()
      sentence.selectNodeContents(document.querySelector(".sky-hero__sentence")!)
      return {
        peek: Math.round(innerHeight - sheet.top),
        title: Math.round(box("#connect").top - innerHeight),
        gap: Math.round(sheet.top - side.bottom),
        words: Math.min(sentence.getBoundingClientRect().top, side.top),
        button: `${innerWidth - side.right} ${side.top}`,
        buttonRight: innerWidth - side.right,
        overlap:
          sentence.getBoundingClientRect().right > side.left &&
          side.top < box(".sky-hero__sentence").bottom,
        sunTop: sun.top,
        sunBottom: sun.bottom,
        horizon: box(".sky-hero__sky").bottom,
      }
    })
  const now = await measure()
  const name = await inspectText(page, "name")
  const margins = `${name.left}px and ${width - name.right}px`
  check(`the edge of the sheet shows, ${label}`, now.peek === 40, `${now.peek}px`)
  check(`the title is not cut in half, ${label}`, now.title >= 0, `${now.title}px`)
  check(`the rise stays clear of the hint, ${label}`, now.gap >= 12, `${now.gap}px`)
  check(`the whole sun shows at noon, ${label}`, now.sunTop >= 0, `${now.sunTop}px`)
  check(
    `the name spans the screen, ${label}`,
    name.left >= 18 && Math.abs(name.left - (width - name.right)) <= 2,
    margins,
  )
  check(
    `the name clears the words, ${label}`,
    name.bottom < now.words,
    `${now.words - name.bottom}px`,
  )
  check(`the words fit side by side, ${label}`, !now.overlap)

  await slider(page).press("End")
  await page.getByText(/^At 11:50 PM/).waitFor()
  const night = await measure()
  check(`the horizon stays put, ${label}`, Math.abs(night.horizon - now.horizon) < 1)
  check(
    `the sun at night clears the words, ${label}`,
    night.sunBottom <= night.words,
    `${(night.words - night.sunBottom).toFixed(1)}px`,
  )
  await slider(page).press("Home")
  const early = await measure()
  check(
    `the way back stays in the same corner, ${label}`,
    early.button === night.button && Math.abs(night.buttonRight - name.left) <= 4,
    `${night.button} and ${early.button}`,
  )
  check(`and beside the words, ${label}`, !night.overlap && !early.overlap)
  check(`the small name never covers the words, ${label}`, !(await nameCoversWords(page)))

  await page.getByRole("link", { name: "Go to contact links" }).click()
  await page.locator(".sheet[data-waiting]").waitFor()
  const heading = (await page.locator("h1").boundingBox())!
  const whole = heading.y >= 0 || heading.y + heading.height <= 0
  check(`the name is not cut in half at the list, ${label}`, whole, `${Math.round(heading.y)}px`)
  // Longer than the change from handle to name.
  await page.waitForTimeout(300)
  const end = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    return {
      name: getComputedStyle(document.querySelector(".sheet-handle__title")!).opacity,
      room: box("#connect").top - box(".sheet-handle__grip").bottom,
      button: box(".sky-hero__return").bottom,
    }
  })
  check(`the handle has turned into the name, ${label}`, end.name === "1", end.name)
  check(`the name keeps its distance from the title, ${label}`, end.room >= 12, `${end.room}px`)
  check(`no part of the way back is left over, ${label}`, end.button <= 0, `${end.button}px`)
  await close()
}

/** The name and the words stay readable with the real sun, glare and clouds behind them. */
async function auditReading(
  time: string,
  weather: Weather,
  colorScheme: "light" | "dark",
  [width, height]: (typeof screens)[number],
) {
  const { page, close } = await openSite(
    browser,
    { time, weather },
    // Twice as sharp, so that even thin strokes have an inside.
    { viewport: { width, height }, colorScheme, deviceScaleFactor: 2, reducedMotion: "reduce" },
  )
  await page.locator(".sky-canvas[data-ready]").waitFor()
  await page.getByText(/ and .* in /).waitFor()
  // The clouds fade in, and the sky changes color with them.
  await page.waitForTimeout(1200)
  const name = await inspectText(page, "name")
  const words = await inspectText(page, "sentence")
  const label = `${time} ${weather} ${colorScheme} ${width}x${height}`
  // Large text needs 3:1, and small text 4.5:1.
  check(`the name can be read, ${label}`, name.contrast >= 3, `${name.contrast.toFixed(2)}:1`)
  check(`so can the words, ${label}`, words.contrast >= 4.5, `${words.contrast.toFixed(2)}:1`)
  await close()
}

/** Visitors see their own time on the path of the sun, once they reach for it. */
async function auditVisitor(width: number, height: number) {
  const label = `${width}x${height}`
  const { page, errors, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear" },
    { viewport: { width, height }, timezoneId: "Europe/Berlin", reducedMotion: "reduce" },
  )
  await page.getByText(/and clear in Ho Chi Minh City, 6 hours ahead of you\.$/).waitFor()
  const theirs = page.locator(".visitor-marker__label")
  const shown = () =>
    page
      .locator(".sun-path, .visitor-marker")
      .evaluateAll((parts) => parts.map((part) => getComputedStyle(part).opacity).join())
  // Longer than the fade.
  const settle = () => page.waitForTimeout(100)

  check(`the path is hidden at first, ${label}`, (await shown()) === "0,0", await shown())
  await page.mouse.move(width / 2, 40)
  await settle()
  check(`pointing at the sky shows the path, ${label}`, (await shown()) === "1,1", await shown())
  check(`the marker tells their time, ${label}`, /^You, 8:0\d AM$/.test(await theirs.innerText()))
  await auditAccessibility(page, `with the visitor's marker, ${label}`)
  await page.mouse.move(width / 2, height - 10)
  await settle()
  check(`the path hides again, ${label}`, (await shown()) === "0,0", await shown())

  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  await settle()
  check(
    `the sun comes after the skip link, ${label}`,
    await slider(page).evaluate((element) => element === document.activeElement),
  )
  check(`keyboard focus shows the path, ${label}`, (await shown()) === "1,1", await shown())

  await page.keyboard.press("Home")
  let onScreen = true
  let inStep = true
  for (let hour = 0; hour < 24; hour++) {
    const { x, right, text, spoken } = await theirs.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const input = document.querySelector("input")!
      return {
        x: box.x,
        right: box.right,
        text: element.textContent,
        spoken: input.getAttribute("aria-valuetext"),
      }
    })
    onScreen &&= x >= 0 && right <= width
    const clock = (at: number) => `${at % 12 || 12}:00 ${at < 12 ? "AM" : "PM"}`
    const own = clock((hour + 18) % 24)
    inStep &&= text === `You, ${own}` && spoken === `${clock(hour)}, clear, ${own} for you`
    await page.keyboard.press("PageUp")
  }
  check(`the marker keeps its distance all day, ${label}`, inStep)
  check(`its label stays on screen all day, ${label}`, onScreen)
  check(`no errors with a visitor from elsewhere, ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** On the city's own time there is nothing to compare. */
async function auditSameTime() {
  const { page, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear" },
    { timezoneId: "Asia/Bangkok", reducedMotion: "reduce" },
  )
  await page.getByText(/and clear in Ho Chi Minh City\.$/).waitFor()
  check("no marker on the city's own time", (await page.locator(".visitor-marker").count()) === 0)
  await close()
}

/** The page opens under the visitor's own sky, and plays from there to the city's. */
async function auditJourney(timezoneId: string) {
  const moment = { time: "14:00", weather: "clear" } as const
  const { page, close } = await openSite(browser, moment, { timezoneId })
  const start = await opening(page)
  const marker = await page
    .locator(".visitor-marker")
    .evaluate((element) => Number((element as HTMLElement).style.getPropertyValue("--x")))
  const sheet = page.locator(".sheet")
  const rise = () => sheet.evaluate((element) => element.getAnimations().at(0)?.playState ?? "over")
  check(`a journey is due, ${timezoneId}`, start.kind === "travel", start.kind)
  check(
    `it starts at the visitor's time, ${timezoneId}`,
    Math.abs(start.sun - marker) < 0.03,
    `${start.sun} and ${marker}`,
  )
  check(`the sheet waits for it, ${timezoneId}`, (await rise()) === "paused")
  check(
    `the words are about the present, ${timezoneId}`,
    /^It’s 2:0\d PM.* hours (ahead of|behind) you\.$/.test(await sentence(page)),
  )
  await page.waitForFunction(() => document.documentElement.dataset.opening === "arrived")
  const end = await opening(page)
  check(
    `it ends in the present, ${timezoneId}`,
    Math.abs(end.sun - 0.6216) < 0.005 && Math.abs(end.sun - start.sun) > 0.05,
    String(end.sun),
  )
  check(`then the sheet rises, ${timezoneId}`, (await rise()) === "running")
  // Longer than the fade.
  await page.waitForTimeout(600)
  const path = await page.locator(".sun-path").evaluate((part) => getComputedStyle(part).opacity)
  check(`and the path fades away, ${timezoneId}`, path === "0", path)
  const shift = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            total += (entry as unknown as { value: number }).value
        })
        observer.observe({ type: "layout-shift", buffered: true })
        setTimeout(() => resolve(total), 100)
      }),
  )
  check(`nothing shifts on the way, ${timezoneId}`, shift < 0.0005, shift.toFixed(4))
  await slider(page).press("Home")
  await page.getByRole("button", { name: "Back to now" }).click()
  await page.getByText(/^It’s 2:0\d PM/).waitFor()
  check(`it happens only once, ${timezoneId}`, (await opening(page)).kind === "arrived")
  await close()

  const eager = await openSite(browser, moment, {
    timezoneId,
    viewport: { width: 1280, height: 800 },
  })
  await slider(eager.page).waitFor()
  await eager.page.mouse.click(640, 200)
  check(`touching the sun ends it, ${timezoneId}`, (await opening(eager.page)).kind === "arrived")
  const chosen = (await opening(eager.page)).sun
  await eager.page.waitForTimeout(600)
  check(
    `and the sun stays where it was put, ${timezoneId}`,
    chosen === (await opening(eager.page)).sun && Math.abs(chosen - 0.5) < 0.01,
    String(chosen),
  )
  await eager.close()
}

/** Dragging with a finger moves the sun sideways, and still lets the page scroll up and down. */
async function auditTouch() {
  const { page, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear" },
    { ...devices["Pixel 7"], timezoneId: "Europe/Berlin", reducedMotion: "reduce" },
  )
  await page.getByText(" and clear in ").waitFor()
  const touch = await page.context().newCDPSession(page)
  const swipe = async (from: [number, number], to: [number, number]) => {
    const at = (x: number, y: number) => ({ touchPoints: [{ x, y }] })
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", ...at(...from) })
    for (let step = 1; step <= 10; step++) {
      const [x, y] = [0, 1].map((axis) => from[axis]! + ((to[axis]! - from[axis]!) * step) / 10)
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", ...at(x!, y!) })
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
  }
  const center = async () => {
    const box = (await page.locator(".sun").boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as [number, number]
  }

  const [, y] = await center()
  await swipe(await center(), [120, y])
  const [x] = await center()
  check("the sun follows a finger", Math.abs(x - 120) <= 8, `${(x - 120).toFixed(1)}px away`)
  const shown = await page.locator(".visitor-marker").evaluate((part) => part.checkVisibility())
  check("the marker shows after a touch", shown)

  const dragged = await sentence(page)
  await page.touchscreen.tap(250, 200)
  await page.waitForFunction(
    (old) => document.querySelector(".sky-hero__sentence")!.textContent !== old,
    dragged,
  )
  const [tapped] = await center()
  check("the sun goes where the sky is tapped", Math.abs(tapped - 250) <= 8, `${tapped}px`)

  const before = await sentence(page)
  await swipe([200, 500], [200, 200])
  await page.waitForTimeout(300)
  check("a vertical swipe scrolls the page", (await page.evaluate(() => scrollY)) > 100)
  check("and leaves the sun alone", (await sentence(page)) === before, await sentence(page))
  await close()
}

async function auditSunrise() {
  const moment = { time: "14:00", weather: "clear" } as const
  const { page, close } = await openSite(browser, moment)
  const sky = page.locator(".sky-hero__sky")
  const rising = () => sky.evaluate((element) => element.getAnimations().length > 0)
  check("the sun rises for a visitor on the city's time", await rising())
  check("its opening is the sunrise", (await opening(page)).kind === "rise")
  await openingEnds(page)
  await slider(page).press("Home")
  await page.getByRole("button", { name: "Back to now" }).click()
  await page.getByText(/^It’s 2:0\d PM/).waitFor()
  check("the sun rises only once", !(await rising()))
  await close()

  for (const [label, zone, options] of [
    ["with reduced motion", "Europe/Berlin", { reducedMotion: "reduce" }],
    ["with reduced motion on the city's time", "Asia/Ho_Chi_Minh", { reducedMotion: "reduce" }],
  ] as const) {
    const still = await openSite(browser, moment, { timezoneId: zone, ...options })
    const { kind, sun } = await opening(still.page)
    check(`no opening ${label}`, kind === undefined && Math.abs(sun - 0.6216) < 0.005, String(sun))
    await still.close()
  }
  const direct = await openSite(browser, moment, { timezoneId: "Europe/Berlin" }, "#connect")
  const { kind } = await opening(direct.page)
  check("no opening on a page opened at the contact links", kind === undefined, kind)
  await direct.close()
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

/** Run every part, or name one: `vp run audit:browser flows`. */
const parts = {
  flows: [
    auditScrubbing,
    auditReducedMotion,
    () => auditNightDrag(1903, 1325),
    () => auditNightDrag(1280, 720),
    () => auditNightDrag(390, 844),
    auditNavigation,
    auditSheet,
    auditColors,
    auditCopying,
    auditWithoutScripts,
    auditSunrise,
    auditTouch,
    auditSameTime,
    () => auditJourney("Europe/Berlin"),
    () => auditJourney("Pacific/Auckland"),
    // From night to day.
    () => auditJourney("America/New_York"),
    () => auditVisitor(1440, 900),
    () => auditVisitor(320, 640),
    ...screens.map((screen) => () => auditFirstScreen(...screen)),
  ],
  reading: [
    ...(["06:12", "06:40", "12:00", "17:00", "17:20", "17:33", "21:00"] as const).flatMap((time) =>
      (
        [
          [1440, 900],
          [390, 844],
        ] as const
      ).flatMap((screen) => [
        () => auditReading(time, "partlyCloudy", "light", [...screen]),
        () => auditReading(time, "partlyCloudy", "dark", [...screen]),
      ]),
    ),
    () => auditReading("17:33", "clear", "light", [1440, 900]),
    () => auditReading("17:33", "clear", "light", [390, 844]),
    () => auditReading("05:50", "rain", "light", [375, 553]),
    () => auditReading("17:33", "rain", "light", [375, 553]),
  ],
  moments: widths.flatMap((width) =>
    schemes.flatMap((scheme) => moments.map((moment) => () => auditMoment(width, scheme, moment))),
  ),
}
const chosen = Object.keys(parts).filter(
  (part) => process.argv[2] === part,
) as (keyof typeof parts)[]
const jobs = (chosen.length ? chosen : (["flows", "reading", "moments"] as const)).flatMap(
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
