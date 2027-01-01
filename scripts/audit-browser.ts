import { mkdir } from "node:fs/promises"

import { devices, webkit } from "@playwright/test"
import type { Browser, Page } from "@playwright/test"

import { launch, openSite, runAll } from "./lib/browser.ts"
import type { Moment, Visitor } from "./lib/browser.ts"
import { contactAudits } from "./lib/contacts.ts"
import { markerAudits } from "./lib/marker.ts"
import { numberAudits } from "./lib/numbers.ts"
import { inspectText, photographStill } from "./lib/pixels.ts"
import { auditAccessibility, check, results } from "./lib/report.ts"
import {
  number,
  numbers,
  pane,
  placeOfHour,
  seam,
  seamReaches,
  skiesSettle,
  words,
} from "./lib/sky.ts"
import { travelAudits } from "./lib/travel.ts"

const email = "phuong@powoftech.me"
const widths = [320, 375, 768, 1024, 1440]
const schemes = ["light", "dark"] as const
type Scheme = (typeof schemes)[number]

/** Day and night, one sky and two, with everything that can be missing. */
const moments: (Moment & { press?: string })[] = [
  { time: "03:00", weather: "clear", visitor: "newYork", theirs: "snow" },
  { time: "06:12", weather: "partlyCloudy" },
  { time: "12:00", weather: "failure", visitor: "berlin", theirs: "frost" },
  { time: "17:40", weather: "rain", visitor: "auckland", theirs: "partlyCloudy", press: "rain" },
  { time: "21:00", weather: "failure", visitor: "blocked" },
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
  [320, 568],
]

/** Phones on their side, with the toolbars and side bars of their browsers showing. */
const sideways: typeof screens = [
  [896, 350],
  [780, 352],
  [667, 331],
  [640, 304],
]

const browser = await launch()
const started = Date.now()

/** Adds up everything that moved without being asked to. */
const layoutShift = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries() as (PerformanceEntry & { value: number })[]
          resolve(entries.reduce((sum, { value }) => sum + value, 0))
        }).observe({ type: "layout-shift", buffered: true })
        setTimeout(() => resolve(0), 300)
      }),
  )
/** Layout, wording and accessibility at one width, appearance, time and weather. */
async function auditMoment(width: number, colorScheme: Scheme, moment: (typeof moments)[number]) {
  const { time, weather, visitor = "nearby", press } = moment
  const label = `${width}px ${colorScheme} ${time} ${weather} ${visitor}`
  const { page, errors, close } = await openSite(browser, moment, {
    viewport: { width, height: 900 },
    colorScheme,
    reducedMotion: "reduce",
  })
  await page.locator(".sky-canvas[data-ready]").waitFor()
  await skiesSettle(page)
  const known = weather !== "failure"
  if (known) await numbers(page, "home").first().waitFor()

  const text = await words(page, "home")
  check(`the city is named, ${label}`, /^I’m in\s+Ho Chi Minh City/.test(text), text)
  check(`and has the right time, ${label}`, /\d+:\d\d [AP]M/.test(text), text)
  check(
    `unknown weather is left out, ${label}`,
    (await numbers(page, "home").count()) === (known ? 4 : 0) && known === text.includes(", "),
    text,
  )
  if (press) await numbers(page, "home").nth(1).click()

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

/** The visitor's sky slides in from the left, with their own time, weather and units. */
async function auditSecondSky(visitor: Visitor, expected: RegExp, coordinates: string) {
  const { page, errors, requests, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear", visitor, theirs: "snow" },
    { viewport: { width: 1440, height: 900 } },
  )
  const first = await page.evaluate(() => ({
    skies: document.documentElement.dataset.skies,
    opening: document.documentElement.dataset.opening,
    breath: document.querySelector(".sheet")!.getAnimations().at(0)?.playState,
  }))
  if (!first.skies) {
    check(`the sheet waits for the second sky, ${visitor}`, first.breath === "paused", first.breath)
  }
  check(`the sun rises first, ${visitor}`, first.opening === "rise")
  await page.locator(".sky-hero[data-skies='two']").waitFor()
  await seamReaches(page, 0.5)
  check(`then the sheet breathes, ${visitor}`, (await breaths(page))[0] === "running")
  const theirs = (await words(page, "visitor")).replace(/\s+/g, " ")
  check(`their side is about them, ${visitor}`, expected.test(theirs), theirs)
  const middle = await pane(page, "home")
    .locator(".place-weather")
    .evaluate((part) => part.getBoundingClientRect().left / innerWidth)
  check(
    `the city's words move to its side, ${visitor}`,
    middle > 0.5 && middle < 0.55,
    String(middle),
  )
  const shift = await layoutShift(page)
  check(`nothing shifts on the way, ${visitor}`, shift < 0.0005, shift.toFixed(4))

  const asked = requests.map((url) => new URL(url))
  const places = asked
    .filter(({ host }) => host.endsWith("open-meteo.com"))
    .map(({ searchParams }) => `${searchParams.get("latitude")},${searchParams.get("longitude")}`)
  const wanted = ["10.7769,106.7009", coordinates].flatMap((place) => [place, place])
  check(
    `each service is asked only for what is needed, ${visitor}`,
    asked.filter(({ host }) => host === "get.geojs.io").length === 1 &&
      places.sort().join(" ") === wanted.sort().join(" "),
    requests.join(" "),
  )
  check(`no errors with two skies, ${visitor}`, errors.length === 0, errors.join("; "))
  await page.reload()
  await seamReaches(page, 0.5)
  check(
    `a second look asks nobody again, ${visitor}`,
    requests.length === 5,
    String(requests.length),
  )
  await close()
}

/** Whenever there is no telling where the visitor is, or what it is like there, one sky is enough. */
async function auditOneSky(label: string, world: Omit<Moment, "time">, count: number) {
  const { page, errors, close } = await openSite(browser, { time: "14:00", ...world })
  await page.locator(":root[data-skies='one']").waitFor()
  if (count) await numbers(page, "home").first().waitFor()
  await page.waitForTimeout(300)
  check(
    `one sky when ${label}`,
    (await seam(page)) === 0 && (await pane(page, "visitor").count()) === 0,
  )
  check(`with the city's numbers when ${label}`, (await numbers(page, "home").count()) === count)
  check(`and no errors when ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** Pointing at a sky makes it wider, without moving anything the visitor is reaching for. */
async function auditWidening() {
  const { page, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear", visitor: "berlin", theirs: "snow" },
    { viewport: { width: 1440, height: 900 } },
  )
  await page.locator(".sky-hero[data-skies='two']").waitFor()
  await seamReaches(page, 0.5)
  const shape = () =>
    page
      .locator(".place-weather, .place-weather__place, .place-weather__detail, .weather-number")
      .evaluateAll((parts) =>
        parts.map((part) => `${part.clientWidth}x${part.clientHeight}`).join(),
      )
  const before = await shape()

  await page.mouse.move(300, 250)
  await seamReaches(page, 0.62)
  check("their side gets wider under the pointer", true)
  check("no word changes lines on the way", (await shape()) === before)
  await page.mouse.move(1200, 250)
  await seamReaches(page, 0.38)
  check("so does the city's", true)

  const button = (await number(page, "home", "UV index").boundingBox())!
  await page.mouse.move(button.x + 20, button.y + 20, { steps: 5 })
  await page.waitForTimeout(300)
  check("numbers stay put under the pointer", (await seam(page)) === 0.38, String(await seam(page)))
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.move(300, 250)
  await page.waitForTimeout(300)
  check("the sides hold still while a number is open", (await seam(page)) === 0.38)
  await page.keyboard.press("Escape")
  await page.mouse.move(700, 890)
  await seamReaches(page, 0.5)
  check("leaving the sky evens them out", true)
  await close()
}

/** Touching a number draws its line for the day on both sides, and both skies act it out. */
async function auditNumbers(width: number, height: number) {
  const label = `${width}x${height}`
  const { page, errors, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear", visitor: "newYork", theirs: "snow" },
    { viewport: { width, height } },
  )
  await page.locator(".sky-canvas[data-ready]").waitFor()
  await page.locator(".sky-hero[data-skies='two']").waitFor()
  await seamReaches(page, 0.5)
  const labels = () => page.locator(".day-marker__label").allInnerTexts()
  const effects = (side: "home" | "visitor") =>
    page.evaluate((side) => {
      const read = (layer: string, name: string) => {
        const element = document.querySelector(`[data-side="${side}"]${layer}`)!
        return Number(getComputedStyle(element).getPropertyValue(name))
      }
      return {
        level: read(" .sky-pane__sky", "--level"),
        rings: read(" .sky-pane__sky", "--rings"),
        dust: read(".sky-mist", "--dust"),
      }
    }, side)
  const settle = () =>
    page.waitForFunction(() =>
      [...document.querySelectorAll(".sky-pane__sky, .sky-mist")].every(
        (part) => part.getAnimations().length === 0,
      ),
    )

  check(`no lines at first, ${label}`, (await labels()).length === 0)
  await number(page, "visitor", "temperature").click()
  await settle()
  const pressed = await page.locator(".weather-number[aria-pressed='true']").count()
  check(`a number is open on both sides, ${label}`, pressed === 2, String(pressed))
  // Fahrenheit for a visitor in the United States: 2 PM and 2 AM on days around 30 and -4 °C.
  check(
    `the lines tell the present, ${label}`,
    (await labels()).join() === "93° now,18° now",
    (await labels()).join(),
  )
  const [hot, cold] = [await effects("home"), await effects("visitor")]
  check(
    `the letters fill up to the temperature, ${label}`,
    hot.level > 0.8 && hot.level < 0.9 && cold.level > 0.15 && cold.level < 0.25,
    `${hot.level} and ${cold.level}`,
  )

  const line = (await pane(page, "home").locator(".day-line").boundingBox())!
  const inside = line.x >= width / 2 - 1 && line.x + line.width <= width + 1 && line.y > 0
  check(`each line stays on its side, ${label}`, inside, JSON.stringify(line))
  await page.mouse.move((await placeOfHour(page, "home", 15)).x, 150)
  check(
    `pointing reads that hour, and the same moment on the other side, ${label}`,
    (await labels()).join() === "93° at 3 PM,18° at 3 AM",
    (await labels()).join(),
  )
  const [mine, theirs] = [await words(page, "home"), await words(page, "visitor")]
  check(
    `the words follow, ${label}`,
    mine.includes("3 PM, clear") && theirs.includes("3 AM, snowing"),
  )
  for (const [x, hour] of [
    [line.x + line.width - 2, "11 PM"],
    [2, "12 AM"],
  ] as const) {
    await page.mouse.move(x, 150)
    const boxes = await page
      .locator(".day-marker__label")
      .evaluateAll((parts) =>
        parts.map((part) => part.getBoundingClientRect()).map(({ left, right }) => [left, right]),
      )
    const [home, visitor] = boxes as [[number, number], [number, number]]
    check(
      `labels stay on their side at ${hour}, ${label}`,
      home[0] >= width / 2 && home[1] <= width && visitor[0] >= 0 && visitor[1] <= width / 2,
      JSON.stringify(boxes),
    )
  }
  await page.locator(".sheet").hover()
  check(
    `leaving goes back to now, ${label}`,
    (await labels()).every((text) => text.endsWith("now")),
  )

  await number(page, "home", "UV index").click()
  await settle()
  const [day, night] = [await effects("home"), await effects("visitor")]
  check(
    `there are as many rings as the UV index says, ${label}`,
    day.rings === 8 && night.rings === 0 && day.level === 1,
    `${day.rings} and ${night.rings}`,
  )
  await number(page, "home", "Air quality").click()
  await settle()
  const [dusty, clearer] = [await effects("home"), await effects("visitor")]
  check(
    `dust hangs in polluted air, ${label}`,
    dusty.dust > 0.2 && dusty.dust > clearer.dust && dusty.rings === 0,
    `${dusty.dust} and ${clearer.dust}`,
  )

  await number(page, "home", "Air quality").click()
  check(`touching it again puts it away, ${label}`, (await labels()).length === 0)
  await number(page, "home", "rain").click()
  check(
    `the sky takes up another number, ${label}`,
    (await labels()).join() === "0% now,70% now",
    (await labels()).join(),
  )
  await page.keyboard.press("Escape")
  check(`so does Escape, ${label}`, (await labels()).length === 0)
  check(`no errors with the numbers, ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** What falls is as thick as its chance, and none falls at zero. Compared by how much is white. */
async function auditFalling() {
  const { page, close } = await openSite(
    browser,
    { time: "21:00", weather: "clear", visitor: "tromso", theirs: "frost" },
    { viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" },
  )
  await page.locator(".sky-canvas[data-ready]").waitFor()
  await skiesSettle(page)
  const picture = (side: "left" | "right") =>
    photographStill(page, { x: side === "left" ? 0 : 600, y: 0, width: 600, height: 40 })
  // The label of the line is up there as well.
  await page.addStyleTag({ content: ".day-line { visibility: hidden !important }" })
  await page.waitForTimeout(1200)
  const before = [await picture("left"), await picture("right")]
  await number(page, "home", "rain").click()
  await page.waitForTimeout(500)
  const after = [await picture("left"), await picture("right")]
  check("a small chance lets something fall", !before[0]!.equals(after[0]!))
  check("no chance lets nothing fall", before[1]!.equals(after[1]!))
  await close()
}

/** Everything a pointer can do works from the keyboard, and is said aloud. */
async function auditKeyboard() {
  const { page, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear", visitor: "berlin", theirs: "snow" },
    { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" },
  )
  await skiesSettle(page)
  await numbers(page, "home").first().waitFor()
  const focused = () => page.evaluate(() => document.activeElement?.textContent)
  const said = () => page.locator(".sky-hero > [aria-live]").innerText()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  check(
    "the numbers come after the skip link",
    (await focused()) === "34° Temperature",
    (await focused()) ?? "",
  )
  await page.keyboard.press("ArrowRight")
  check("arrows do nothing until a number is open", (await page.locator(".day-line").count()) === 0)
  await page.keyboard.press("Enter")
  check(
    "opening a number says what the lines show",
    (await said()) === "Temperature today: 26° to 34° in Ho Chi Minh City, −8° to 0° in Berlin",
    await said(),
  )
  await page.keyboard.press("ArrowRight")
  check(
    "arrows move through the day",
    (await said()) === "Temperature: 34° at 3 PM in Ho Chi Minh City, −4° at 9 AM in Berlin",
    await said(),
  )
  for (let press = 0; press < 20; press++) await page.keyboard.press("ArrowLeft")
  check("and stop at midnight", (await said()).includes("at 12 AM"), await said())
  check("focus stays on the number", (await focused())?.endsWith("Temperature") === true)
  await auditAccessibility(page, "with a number open")
  await page.keyboard.press("Escape")
  check("escape closes it from the keyboard", (await page.locator(".day-line").count()) === 0)
  for (let press = 0; press < 4; press++) await page.keyboard.press("Tab")
  check(
    "their numbers follow the city's",
    (await focused()) === "−5° Temperature",
    (await focused()) ?? "",
  )
  await close()
}

/** A finger taps, and always scrolls the page when it moves up or down. */
async function auditTouch() {
  const { page, close } = await openSite(
    browser,
    { time: "14:00", weather: "clear", visitor: "berlin", theirs: "snow" },
    { ...devices["Pixel 7"], reducedMotion: "reduce" },
  )
  await skiesSettle(page)
  await numbers(page, "home").first().waitFor()
  const touch = await page.context().newCDPSession(page)
  const swipe = async (from: [number, number], to: [number, number]) => {
    const at = (x: number, y: number) => ({ touchPoints: [{ x, y }] })
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", ...at(...from) })
    for (let step = 1; step <= 10; step++) {
      const [x, y] = [0, 1].map((axis) => from[axis]! + ((to[axis]! - from[axis]!) * step) / 10)
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", ...at(x!, y!) })
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    // The page coasts on for a while, and a tap would only stop it.
    let [before, after] = [-1, 0]
    while (before !== after) {
      before = after
      await page.waitForTimeout(150)
      after = await page.evaluate(() => scrollY)
    }
  }
  const scrolls = async (label: string) => {
    await swipe([100, 350], [100, 100])
    check(
      `a swipe over the sky scrolls the page ${label}`,
      (await page.evaluate(() => scrollY)) > 100,
    )
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(100)
  }

  await scrolls("at first")
  check("and widens nothing", (await seam(page)) === 0.5)
  await page.touchscreen.tap(60, 150)
  await seamReaches(page, 0.56)
  check("a tap widens a side", true)
  await page.touchscreen.tap(60, 150)
  await seamReaches(page, 0.5)
  check("another tap evens them out", true)

  await number(page, "home", "temperature").tap()
  const labels = () => page.locator(".day-marker__label").allInnerTexts()
  await scrolls("with a number open")
  check(
    "and reads no other hour",
    (await labels()).every((text) => text.endsWith("now")),
    (await labels()).join(),
  )
  await page.touchscreen.tap(8, 150)
  await page.locator("button.day-marker__label").first().waitFor()
  check(
    "a tap pins an hour",
    /at 6 AM,.* at 12 AM$/.test((await labels()).join()),
    (await labels()).join(),
  )
  await close()
}

async function auditOpening() {
  const moment = { time: "14:00", weather: "clear" } as const
  const { page, close } = await openSite(browser, moment)
  const rising = () =>
    page.evaluate(() =>
      document
        .querySelector(".sky-pane__sky")!
        .getAnimations()
        .some((each) => (each as CSSAnimation).animationName === "sun-rise"),
    )
  check("the page opens with the sun rising", await rising())
  while (await rising()) await page.waitForTimeout(50)
  await numbers(page, "home").first().click()
  await numbers(page, "home").first().click()
  check("the sun rises only once", !(await rising()))
  await close()

  for (const [label, options, hash] of [
    ["with reduced motion", { reducedMotion: "reduce" }, ""],
    ["on a page opened at the contact links", {}, "#connect"],
  ] as const) {
    const still = await openSite(browser, { ...moment, visitor: "berlin" }, options, hash)
    const opening = await still.page.evaluate(() => document.documentElement.dataset.opening)
    check(`no sunrise ${label}`, opening === undefined, opening)
    await still.page.locator(".sky-hero[data-skies='two']").waitFor()
    if (label === "with reduced motion") {
      check("the second sky is simply there", (await seam(still.page)) === 0.5)
      await number(still.page, "home", "UV index").click()
      const rings = await pane(still.page, "home")
        .locator(".sky-pane__sky")
        .evaluate((element) => ({
          count: getComputedStyle(element).getPropertyValue("--rings"),
          moving: element.getAnimations().length,
        }))
      check(
        "and so are the rings",
        rings.count === "8" && rings.moving === 0,
        JSON.stringify(rings),
      )
    }
    await still.close()
  }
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

/** The edge of the sheet leads to the list. */
async function auditSheet() {
  const viewport = { width: 1440, height: 900 }
  const { page, close } = await openSite(
    browser,
    { time: "12:00", weather: "clear" },
    { viewport, reducedMotion: "reduce" },
  )
  const handle = page.getByRole("link", { name: "Go to contact links" })
  const raised = page.locator(".sheet-handle[data-raised]")
  const lastLineShows = () =>
    page
      .locator(".contact-line")
      .last()
      .evaluate((line) => line.getBoundingClientRect().bottom <= innerHeight)
  await page.locator(":root[data-skies]").waitFor()
  check("the list starts out below the screen", !(await lastLineShows()))
  check("the sheet holds still with reduced motion", (await breaths(page)).length === 0)
  // Far from the bar, to prove that the whole edge can be pressed.
  await page.mouse.click(200, viewport.height - 12)
  await raised.waitFor()
  check("pressing the edge of the sheet shows the list", await lastLineShows())
  await page.evaluate(() => scrollTo(0, 0))
  await handle.press("Enter")
  await raised.waitFor()
  check("the handle works from the keyboard", await lastLineShows())
  check(
    "the handle hands focus to the list",
    (await page.evaluate(() => document.activeElement?.id)) === "connect",
  )
  await close()
}

/** The endless animations: of the sheet, the bar on its handle, and the title that stays in place. */
const breaths = (page: Page) =>
  page.evaluate(() =>
    document
      .querySelector(".sheet")!
      .getAnimations({ subtree: true })
      .filter(({ effect }) => effect!.getTiming().iterations === Infinity)
      .map(({ playState }) => playState),
  )

/** Holds them at a moment, in milliseconds from the start of the first breath. */
const breatheTo = (page: Page, time: number) =>
  page.evaluate((time) => {
    const sheet = document.querySelector(".sheet")!
    for (const animation of sheet.getAnimations({ subtree: true })) {
      const { delay, iterations } = animation.effect!.getTiming()
      if (iterations !== Infinity) continue
      animation.pause()
      animation.currentTime = delay! + time
    }
    const words = [...document.querySelectorAll(".place-weather")]
    return {
      rise: -Number.parseFloat(getComputedStyle(sheet).translate.split(" ")[1] ?? "0"),
      bar: Number.parseFloat(
        getComputedStyle(document.querySelector(".sheet-handle__grip")!, "::before").scale,
      ),
      room:
        sheet.getBoundingClientRect().top -
        Math.max(...words.map((part) => part.getBoundingClientRect().bottom)),
    }
  }, time)

/** Before the visitor does anything, the sheet breathes to show that it is there. */
async function auditBreathing(way: "scroll" | "click" | "tap" | "key") {
  const viewport = way === "tap" ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const { page, errors, close } = await openSite(
    browser,
    { time: "12:00", weather: "clear", visitor: "newYork" },
    { viewport, hasTouch: way === "tap" },
  )
  await page.locator(".sky-hero[data-skies='two']").waitFor()
  const label = `until a ${way}`
  check(
    `the sheet and its bar breathe, ${label}`,
    (await breaths(page)).join() === "running,running,running",
    (await breaths(page)).join(),
  )
  if (way === "click") {
    await page.mouse.move(300, viewport.height - 12)
    check(
      "pointing at the edge holds its breath",
      (await breaths(page)).every((state) => state === "paused"),
    )
    await page.mouse.move(300, 300)
    check(
      "and lets go of it",
      (await breaths(page)).every((state) => state === "running"),
    )
  }
  const steps = []
  // Two breaths, by hand, so that a busy computer can't miss the highest point.
  for (let time = 0; time <= 8000; time += 100) steps.push(await breatheTo(page, time))
  const rises = steps.map(({ rise }) => rise)
  for (const [breath, part] of [rises.slice(0, 41), rises.slice(40)].entries()) {
    const highest = Math.max(...part)
    check(
      `breath ${breath + 1} is a small one, ${label}`,
      highest >= 8 && highest <= 12.01 && part[0] === 0 && part.at(-1) === 0,
      `${highest}px`,
    )
  }
  check(
    `the bar goes along, ${label}`,
    steps.every(({ rise, bar }) => Math.abs(bar - 1 - rise / 24) < 0.01),
  )
  const room = Math.min(...steps.map((step) => step.room))
  check(`the sheet never reaches the words, ${label}`, room >= 4, `${room}px`)

  // At its highest, so that a jump would show.
  const { rise } = await breatheTo(page, 1600)
  await page.evaluate(() => {
    const sheet = document.querySelector(".sheet")!
    const animate = sheet.animate.bind(sheet)
    // What it does from there, which is over too soon to be looked at from here.
    sheet.animate = (keyframes, options) => {
      sheet.setAttribute("data-from", String((keyframes as Keyframe[])[0]!.translate))
      return animate(keyframes, options)
    }
  })
  if (way === "scroll") await page.mouse.wheel(0, 120)
  if (way === "click") await page.mouse.click(300, 300)
  if (way === "tap") await page.touchscreen.tap(200, 200)
  if (way === "key") await page.keyboard.press("Tab")
  await page.locator(".sheet[data-resting]").waitFor()
  const from = await page.locator(".sheet").getAttribute("data-from")
  check(`it goes on from where it was, ${label}`, from === `0px ${-rise}px`, from ?? "nowhere")
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector(".sheet")!).translate === "none",
  )
  check(`and comes to rest, ${label}`, (await breaths(page)).length === 0)
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }))
  await page.locator(".sheet-handle[data-raised]").waitFor()
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
  await page.locator(".sheet-handle:not([data-raised])").waitFor()
  check(`it stays at rest back at the top, ${label}`, (await breaths(page)).length === 0)
  check(`no errors, ${label}`, errors.length === 0, errors.join("; "))
  await close()

  if (way !== "scroll") return
  const further = await openSite(
    browser,
    { time: "12:00", weather: "clear" },
    { viewport },
    "#connect",
  )
  await further.page.locator(":root[data-skies]").waitFor()
  await further.page.locator(".sheet[data-resting]").waitFor()
  check("a page that opens at the list is at rest", (await breaths(further.page)).length === 0)
  await further.close()
}

/** Going to the list ends in the same place, also if the sheet is up at that moment. */
async function auditLeavingMidBreath(way: "click" | "tap" | "key") {
  const viewport = way === "click" ? { width: 1440, height: 900 } : { width: 390, height: 844 }
  const { page, close } = await openSite(
    browser,
    { time: "12:00", weather: "clear" },
    { viewport, hasTouch: way === "tap" },
  )
  await page.locator(":root[data-skies]").waitFor()
  await breatheTo(page, 1600)
  const [x, y] = [viewport.width / 2, viewport.height - 20] as const
  if (way === "click") await page.mouse.click(x, y)
  if (way === "tap") await page.touchscreen.tap(x, y)
  if (way === "key") {
    await page.getByRole("link", { name: "Go to contact links" }).focus()
    await page.keyboard.press("Enter")
  }
  const arrived = await page
    .waitForFunction(() => {
      const { top } = document.querySelector(".sheet")!.getBoundingClientRect()
      return Math.abs(top - 16) < 1
    })
    .then(
      () => true,
      () => false,
    )
  const top = await page.locator(".sheet").evaluate((sheet) => sheet.getBoundingClientRect().top)
  check(`the sheet comes up all the way from a breath, by ${way}`, arrived, `${top}px`)
  await close()
}

/** Scrolls from the sky to the list, and reports whether the small name ever covers the words. */
const nameCoversWords = (page: Page) =>
  page.evaluate(async () => {
    let covered = false
    for (let top = 0; top <= document.documentElement.scrollHeight - innerHeight; top += 30) {
      scrollTo(0, top)
      // Two frames, so that the page has noticed where it is.
      for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame)
      const words = [...document.querySelectorAll(".place-weather")]
      const name = document.querySelector(".sheet-handle__title")!.getBoundingClientRect()
      covered ||= words.some((part) => name.top < part.getBoundingClientRect().bottom)
    }
    scrollTo(0, 0)
    return covered
  })

/** The sky fills the screen down to the edge of the sheet, and everything on it has its place. */
async function auditFirstScreen(width: number, height: number, visitor: Visitor) {
  const label = `${width}x${height} ${visitor}`
  const { page, close } = await openSite(
    browser,
    // The longest words there are, and the widest numbers.
    { time: "12:50", weather: "partlyCloudy", visitor, theirs: "rain" },
    { viewport: { width, height }, reducedMotion: "reduce" },
  )
  const horizon = () =>
    pane(page, "home")
      .locator(".sky-pane__sky")
      .evaluate((sky) => sky.getBoundingClientRect().bottom)
  const early = await horizon()
  await skiesSettle(page)
  await numbers(page, "home").first().waitFor()
  // Two halves on a phone on its side need a second row for their words, and get a smaller name.
  const makesRoom = height <= 480 && visitor !== "nearby"
  if (!makesRoom) check(`the horizon stays put, ${label}`, Math.abs((await horizon()) - early) < 1)

  const now = await page.evaluate(() => {
    const box = (element: Element) => element.getBoundingClientRect()
    const find = (selector: string) => box(document.querySelector(selector)!)
    const sheet = find(".sheet")
    const edge =
      Number(getComputedStyle(document.querySelector(".sky-hero")!).getPropertyValue("--seam")) *
      innerWidth
    const tiles = [...document.querySelectorAll(".weather-number")]
    const parts = [
      ...document.querySelectorAll(
        ".place-weather__place, .place-weather__detail, .weather-number",
      ),
    ]
    const sideOf = (element: Element) => element.closest<HTMLElement>(".sky-pane")!.dataset.side
    const overlaps = (first: DOMRect, second: DOMRect) =>
      first.left < second.right - 0.5 &&
      second.left < first.right - 0.5 &&
      first.top < second.bottom - 0.5 &&
      second.top < first.bottom - 0.5
    return {
      peek: Math.round(innerHeight - sheet.top),
      addresses: Math.round(find(".contact-line").top - innerHeight),
      gap: Math.round(sheet.top - Math.max(...tiles.map((tile) => box(tile).bottom))),
      words: Math.min(
        ...[...document.querySelectorAll(".place-weather__place")].map((part) => box(part).top),
      ),
      sunTop: find(".sun").top,
      count: tiles.length,
      lowest: Math.min(...tiles.map((tile) => box(tile).height)),
      cramped: tiles
        .filter((tile) => {
          // The word is only read aloud where there is an icon.
          const seen = [...tile.children].filter(
            (part) => part.checkVisibility() && getComputedStyle(part).position !== "absolute",
          )
          const ink = {
            left: Math.min(...seen.map((part) => box(part).left)),
            right: Math.max(...seen.map((part) => box(part).right)),
          }
          const tileBox = box(tile)
          return ink.left < tileBox.left + 2 || ink.right > tileBox.right - 2
        })
        .map((tile) => tile.textContent),
      strays: parts.filter((part) => {
        const { left, right } = box(part)
        return sideOf(part) === "home" ? left < edge || right > innerWidth : right > edge
      }).length,
      collisions: parts.flatMap((part, index) =>
        parts.slice(index + 1).filter((other) => overlaps(box(part), box(other))),
      ).length,
      city: [
        ...document.querySelectorAll('.sky-pane[data-side="home"] .place-weather__place'),
      ].every((part) => part.scrollWidth <= part.clientWidth),
      rows: new Set(tiles.map((tile) => Math.round(box(tile).top))).size,
    }
  })
  const name = await inspectText(page, "name")
  check(`the name shows whole, ${label}`, name.top >= 4, `${name.top}px`)
  check(`the edge of the sheet shows, ${label}`, now.peek === 40, `${now.peek}px`)
  check(`no address is cut in half, ${label}`, now.addresses >= 0, `${now.addresses}px`)
  check(`the rise stays clear of the numbers, ${label}`, now.gap >= 12, `${now.gap}px`)
  check(`the whole sun shows at noon, ${label}`, now.sunTop >= 0, `${now.sunTop}px`)
  check(
    `the name spans the screen, ${label}`,
    name.left >= 18 &&
      (makesRoom
        ? name.right > width * 0.6 && name.right <= width - name.left
        : Math.abs(name.left - (width - name.right)) <= 2),
    `${name.left}px and ${width - name.right}px`,
  )
  check(
    `the name clears the words, ${label}`,
    name.bottom < now.words,
    `${now.words - name.bottom}px`,
  )
  check(
    `all numbers show, ${label}`,
    now.count === (visitor === "nearby" ? 4 : 8),
    String(now.count),
  )
  check(`they are easy to touch, ${label}`, now.lowest >= 44, `${now.lowest}px`)
  check(`they fit their buttons, ${label}`, now.cramped.length === 0, now.cramped.join())
  check(`everything stays on its side, ${label}`, now.strays === 0, String(now.strays))
  check(`nothing overlaps, ${label}`, now.collisions === 0, String(now.collisions))
  check(`the city's name fits, ${label}`, now.city)
  check(`numbers line up on both sides, ${label}`, now.rows <= 2, String(now.rows))
  check(`the small name never covers the words, ${label}`, !(await nameCoversWords(page)))

  // The sheet breathes until the visitor does something, and only what holds still gets clicked.
  await page.keyboard.press("Shift")
  await page.getByRole("link", { name: "Go to contact links" }).click()
  await page.locator(".sheet-handle[data-raised]").waitFor()
  const heading = (await page.locator("h1").boundingBox())!
  const whole = heading.y >= 0 || heading.y + heading.height <= 0
  check(`the name is not cut in half at the list, ${label}`, whole, `${Math.round(heading.y)}px`)
  // Longer than the change from handle to name.
  await page.waitForTimeout(300)
  const end = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    const tiles = [...document.querySelectorAll(".weather-number")]
    return {
      name: getComputedStyle(document.querySelector(".sheet-handle__title")!).opacity,
      room: box(".contact-line").top - box(".sheet-handle__grip").bottom,
      numbers: Math.max(...tiles.map((tile) => tile.getBoundingClientRect().bottom)),
    }
  })
  check(`the handle has turned into the name, ${label}`, end.name === "1", end.name)
  check(`the name keeps its distance from them, ${label}`, end.room >= 2, `${end.room}px`)
  check(`no part of a number is left over, ${label}`, end.numbers <= 0, `${end.numbers}px`)
  await close()
}

/** On a phone on its side there is room for the line of the day, and the page blends into the browser. */
async function auditSideways(
  engine: Browser,
  [width, height]: (typeof screens)[number],
  visitor: Visitor,
) {
  const label = `${engine.browserType().name()} ${width}x${height} ${visitor}`
  const { page, errors, close } = await openSite(
    engine,
    { time: "17:20", weather: "partlyCloudy", visitor, theirs: "snow" },
    { viewport: { width, height }, reducedMotion: "reduce" },
  )
  await skiesSettle(page)
  await numbers(page, "home").first().waitFor()
  const surroundings = () =>
    page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("i"))
      const [sky, sheet] = ["var(--sky-zenith)", "var(--sheet)"].map((color) => {
        probe.style.color = color
        return getComputedStyle(probe).color
      })
      probe.remove()
      const { backgroundColor } = getComputedStyle(document.body)
      return { [sky!]: "sky", [sheet!]: "sheet" }[backgroundColor] ?? backgroundColor
    })
  check(`the page is surrounded by sky, ${label}`, (await surroundings()) === "sky")

  for (const measure of ["temperature", "UV index"]) {
    await number(page, "home", measure).click()
    const sides = await page.evaluate(() =>
      [...document.querySelectorAll(".sky-pane")].map((pane) => {
        const box = (selector: string) => pane.querySelector(selector)!.getBoundingClientRect()
        const [line, dot, tag] = [".day-line path", ".day-marker__dot", ".day-marker__label"].map(
          box,
        )
        // The letters start a little below the top of their box, which is empty there.
        const { fontSize } = getComputedStyle(pane.querySelector(".letters")!)
        const horizon = box(".sky-pane__sky").bottom
        return {
          across: line!.width,
          reach: [line!.left, line!.right],
          lowest: Math.max(line!.bottom, dot!.bottom, tag!.bottom),
          highest: tag!.top,
          letters: horizon - 0.735 * Number.parseFloat(fontSize),
        }
      }),
    )
    const share = width / sides.length
    check(
      `the line of the day spans its side, ${measure} ${label}`,
      sides.every(({ across }) => Math.abs(across / share - 0.86) < 0.03),
      sides.map(({ reach }) => reach.map(Math.round).join("-")).join(" "),
    )
    check(
      `and has its place above the name, ${measure} ${label}`,
      sides.every(({ highest, lowest, letters }) => highest >= 0 && lowest <= letters),
      JSON.stringify(sides),
    )
  }

  // The sheet breathes until the visitor does something, and only what holds still gets clicked.
  await page.keyboard.press("Shift")
  await page.getByRole("link", { name: "Go to contact links" }).click()
  await page.locator(".sheet-handle[data-raised]").waitFor()
  check(`then by the sheet, ${label}`, (await surroundings()) === "sheet")
  check(`no errors sideways, ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** The name and the words stay readable with the real sun, glare, clouds and effects behind them. */
async function auditReading(
  moment: Moment,
  colorScheme: Scheme,
  [width, height]: (typeof screens)[number],
  press?: string,
  hour?: number,
) {
  const { page, close } = await openSite(
    browser,
    moment,
    // Twice as sharp, so that even thin strokes have an inside.
    { viewport: { width, height }, colorScheme, deviceScaleFactor: 2, reducedMotion: "reduce" },
  )
  await page.locator(".sky-canvas[data-ready]").waitFor()
  await skiesSettle(page)
  await numbers(page, "home").first().waitFor()
  if (press) await number(page, "home", press).click()
  if (hour !== undefined) {
    const { x, y } = await placeOfHour(page, "home", hour)
    await page.mouse.click(x, y)
  }
  // The clouds fade in, and the sky changes color with them.
  await page.waitForTimeout(1200)
  const two = moment.visitor !== undefined
  const label = `${moment.time} ${moment.weather} ${moment.visitor ?? "alone"} ${press ?? "at rest"}${hour === undefined ? "" : ` at ${hour}`} ${colorScheme} ${width}x${height}`
  // Large text needs 3:1, and small text 4.5:1.
  for (const [text, minimum] of [
    ["name", 3],
    ["words", 4.5],
  ] as const) {
    const { contrasts } = await inspectText(page, text)
    const { left, right } = contrasts
    check(
      `the ${text} can be read, ${label}`,
      right !== null && right >= minimum,
      `${right?.toFixed(2)}:1`,
    )
    if (two)
      check(
        `also on their side, ${label}`,
        left !== null && left >= minimum,
        `${text} ${left?.toFixed(2)}:1`,
      )
  }
  await close()
}

const pageColors = (page: Page) =>
  page.evaluate(() => {
    const color = (selector: string, property: "color" | "backgroundColor") =>
      getComputedStyle(document.querySelector(selector)!)[property]
    return [
      color("body", "backgroundColor"),
      color("#root", "backgroundColor"),
      ...[...document.querySelectorAll(".address__word")].map(
        (word) => getComputedStyle(word).color,
      ),
      color(".copy-button", "backgroundColor"),
    ]
  })

async function auditColors() {
  const options = {
    viewport: { width: 1280, height: 900 },
    colorScheme: "light",
    reducedMotion: "reduce",
  } as const
  // The page goes by the city's sky, whatever the visitor's looks like.
  const noon = await openSite(
    browser,
    { time: "12:00", weather: "clear", visitor: "newYork" },
    options,
  )
  await skiesSettle(noon.page)
  const atNoon = await pageColors(noon.page)
  await noon.close()
  const { page, close } = await openSite(
    browser,
    { time: "00:00", weather: "clear", visitor: "newYork" },
    options,
  )
  await skiesSettle(page)
  const atMidnight = await pageColors(page)
  check(
    "the whole page follows the sky",
    atNoon.every((color, index) => color !== atMidnight[index]),
    `${atNoon.join(" ")} then ${atMidnight.join(" ")}`,
  )
  // The build has dropped this before, which only Safari made up for.
  const glass = await page
    .locator(".weather-number")
    .first()
    .evaluate((button) => getComputedStyle(button).backdropFilter)
  check("the numbers are made of glass", glass.includes("blur"), glass)

  await page.locator(".contact-line__link").nth(2).hover()
  await page.waitForTimeout(400)
  await auditAccessibility(page, "at midnight")
  await close()
}

/** The stamp in the browser's tab, and the files for everything else that shows an icon. */
async function auditIcon() {
  const { page, close } = await openSite(browser, {
    time: "12:00",
    weather: "failure",
    visitor: "newYork",
    theirs: "clear",
  })
  await skiesSettle(page)
  const live = page.locator('link[rel="icon"][type="image/svg+xml"]')
  const icon = async () => decodeURIComponent((await live.getAttribute("href"))!)
  const sky = () => page.locator('meta[name="theme-color"]').getAttribute("content")

  // Not from inside the page, where Playwright blocks /favicon.ico.
  const file = async (selector: string) => {
    const path = await page.locator(`link${selector}`).getAttribute("href")
    return (await page.request.get(new URL(path!, page.url()).href)).body()
  }
  const atNoon = await icon()
  const svg = (await page.request.get(new URL("/favicon.svg", page.url()).href)).text()
  check("the icon file is the stamp at noon", atNoon.endsWith(`,${(await svg).trim()}`), atNoon)
  const ico = await file('[rel="icon"][sizes="32x32"]')
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => ico[6 + 16 * index])
  check("old browsers and search results get theirs", sizes.join() === "16,32,48", sizes.join())
  const touch = await file('[rel="apple-touch-icon"]')
  check("phones get a large one", touch.readUInt32BE(16) === 180 && touch.readUInt32BE(20) === 180)
  check("the icon has the color of the sky", atNoon.includes(`stop-color="${await sky()}"`), atNoon)
  const drawn = await live.evaluate(async (link) => {
    const image = new Image()
    image.src = (link as HTMLLinkElement).href
    await image.decode()
    const context = new OffscreenCanvas(16, 16).getContext("2d")!
    context.drawImage(image, 0, 0, 16, 16)
    const at = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data].join(" ")
    return { outside: at(0, 8), hole: at(2, 0), tooth: at(3, 0) }
  })
  check(
    "it is drawn in whole pixels",
    drawn.outside === "0 0 0 0" && drawn.hole === "0 0 0 64" && drawn.tooth === "255 255 255 255",
    JSON.stringify(drawn),
  )

  // Browsers load an icon again each time it is set.
  await live.evaluate((link) => {
    new MutationObserver((changes) => {
      link.ownerDocument.documentElement.dataset.icons = String(changes.length)
    }).observe(link, { attributes: true })
  })
  await page.locator(".weather-number").first().click()
  await page.clock.runFor(30_000)
  const loads = await page.locator("html").getAttribute("data-icons")
  check("the icon is left alone while the sky is the same", loads === null, String(loads))

  await page.clock.fastForward("09:00:00")
  await page.waitForFunction(
    (before) =>
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content !== before,
    /stop-color="(#\w+)"/.exec(atNoon)![1],
  )
  const atNight = await icon()
  check(
    "it follows the city's sky into the night",
    atNight.includes(`stop-color="${await sky()}"`) && atNight.includes("#ffdf9e"),
    atNight,
  )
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
  const text = (await words(page, "home")).replace(/\s+/g, " ")
  check("city shows without scripts", text === "I’m in Ho Chi Minh City Vietnam", text)
  const links = await page
    .locator(".contact-line__link")
    .evaluateAll((items) => items.map((item) => item.getAttribute("href")))
  check(
    "every contact link works without scripts",
    links.length === 5 && links[0] === `mailto:${email}`,
    links.join(", "),
  )
  check(
    "and nothing offers what needs one",
    !(await page.locator(".contacts__swap").isVisible()) &&
      !(await page.locator(".postcard-message__text").isVisible()),
  )
  check("the sheet holds still without scripts", !(await breaths(page)).includes("running"))
  await context.close()
}

const laptop: (typeof screens)[number] = [1440, 900]
const phone: (typeof screens)[number] = [390, 844]
const eachWay = (moment: Moment, press?: string, hour?: number) =>
  [laptop, phone].flatMap((screen) =>
    schemes.map((scheme) => () => auditReading(moment, scheme, screen, press, hour)),
  )

/** Safari's engine, which is behind the other browsers on an iPhone as well. */
const safari = await webkit.launch()

/** Both, or the one that is named after the part: `vp run audit:browser contacts webkit`. */
const engines = [browser, safari].filter(
  (engine) => !process.argv[3] || process.argv[3] === engine.browserType().name(),
)

/** Run every part, or name one: `vp run audit:browser flows`. */
const parts = {
  flows: [
    () => auditSecondSky("newYork", /^You’re near New York 2:00 AM, snowing 1\d° /, "40.8,-74"),
    () => auditSecondSky("berlin", /^You’re near Berlin 8:00 AM, snowing −\d° /, "52.5,13.3"),
    () => auditSecondSky("auckland", /^You’re near Auckland 8:00 PM, snowing −\d° /, "-36.8,174.8"),
    // The same time, and still another sky.
    () => auditSecondSky("hanoi", /^You’re near Hanoi 2:00 PM, snowing 0° /, "21,105.8"),
    () => auditOneSky("the visitor is nearby", { weather: "clear", visitor: "nearby" }, 4),
    () => auditOneSky("only the country is known", { weather: "clear", visitor: "vague" }, 4),
    () => auditOneSky("the lookup is blocked", { weather: "clear", visitor: "blocked" }, 4),
    () =>
      auditOneSky(
        "their weather is missing",
        { weather: "clear", visitor: "berlin", theirs: "failure" },
        4,
      ),
    () => auditOneSky("all weather is missing", { weather: "failure", visitor: "berlin" }, 0),
    auditWidening,
    () => auditNumbers(1440, 900),
    () => auditNumbers(390, 844),
    auditFalling,
    auditKeyboard,
    auditTouch,
    auditOpening,
    auditNavigation,
    auditSheet,
    ...(["scroll", "click", "tap", "key"] as const).map((way) => () => auditBreathing(way)),
    ...(["click", "tap", "key"] as const).map((way) => () => auditLeavingMidBreath(way)),
    auditColors,
    auditIcon,
    auditCopying,
    auditWithoutScripts,
    ...screens.flatMap((screen) => [
      () => auditFirstScreen(...screen, "longName"),
      () => auditFirstScreen(...screen, "nearby"),
    ]),
  ],
  reading: [
    ...["06:12", "06:40", "12:00", "17:00", "17:20", "17:33", "21:00"].flatMap((time) =>
      eachWay({ time, weather: "partlyCloudy" }),
    ),
    // Night beside day, and their sunrise and sunset behind the letters.
    ...eachWay({ time: "14:00", weather: "clear", visitor: "newYork", theirs: "frost" }),
    ...eachWay({ time: "14:20", weather: "rain", visitor: "berlin", theirs: "clear" }),
    ...eachWay({ time: "21:50", weather: "clear", visitor: "berlin", theirs: "partlyCloudy" }),
    ...eachWay({ time: "05:50", weather: "partlyCloudy", visitor: "auckland", theirs: "clear" }),
    // With each effect at its strongest.
    ...["temperature", "rain"].flatMap((press) =>
      eachWay({ time: "17:33", weather: "rain", visitor: "newYork", theirs: "snow" }, press),
    ),
    ...["12:00", "17:33", "21:00"].flatMap((time) =>
      ["Air quality", "UV index"].flatMap((press) =>
        eachWay({ time, weather: "worst", visitor: "newYork" }, press, 12),
      ),
    ),
    () => auditReading({ time: "17:33", weather: "clear" }, "light", laptop),
    () => auditReading({ time: "17:33", weather: "clear" }, "light", phone),
    () => auditReading({ time: "05:50", weather: "rain" }, "light", [375, 553]),
    () => auditReading({ time: "17:33", weather: "rain" }, "light", [375, 553]),
    ...schemes.flatMap((scheme) => [
      () => auditReading({ time: "12:00", weather: "clear" }, scheme, sideways[0]!),
      () =>
        auditReading(
          { time: "17:20", weather: "partlyCloudy", visitor: "newYork", theirs: "snow" },
          scheme,
          sideways[1]!,
          "temperature",
        ),
    ]),
  ],
  sideways: sideways.flatMap((screen) =>
    (["longName", "nearby"] as const).flatMap((visitor) => [
      () => auditFirstScreen(...screen, visitor),
      () => auditSideways(browser, screen, visitor),
      () => auditSideways(safari, screen, visitor),
    ]),
  ),
  numbers: engines.flatMap((engine) => numberAudits(engine, [...screens, ...sideways])),
  marker: engines.flatMap((engine) => markerAudits(engine, [...screens, ...sideways])),
  travel: engines.flatMap((engine) => travelAudits(engine, [...screens, ...sideways])),
  contacts: engines.flatMap((engine) => contactAudits(engine, [...screens, ...sideways])),
  moments: widths.flatMap((width) =>
    schemes.flatMap((scheme) => moments.map((moment) => () => auditMoment(width, scheme, moment))),
  ),
}
const names = Object.keys(parts) as (keyof typeof parts)[]
const chosen = names.filter((part) => process.argv[2] === part)
const jobs = (chosen.length ? chosen : names).flatMap((part) => parts[part])

try {
  await mkdir("artifacts", { recursive: true })
  await runAll(jobs, (error) =>
    check("ran to the end", false, error instanceof Error ? error.message.slice(0, 400) : ""),
  )
} finally {
  await Promise.all([browser.close(), safari.close()])
}

const { passed, failed } = results()
console.log(`${passed} passed, ${failed} failed in ${Math.round((Date.now() - started) / 1000)}s`)
if (failed) process.exitCode = 1
