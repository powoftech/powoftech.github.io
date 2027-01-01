import type { Browser, BrowserContextOptions, Page } from "@playwright/test"

import { openSite } from "./browser.ts"
import type { Moment } from "./browser.ts"
import { readReds, redraw } from "./pixels.ts"
import { check } from "./report.ts"
import { labels, number, numbers, pane, placeOfHour, skiesSettle } from "./sky.ts"
import type { Side } from "./sky.ts"

/** The dot on the line of the day, the drop of glass it turns into, and the label above it. */

const laptop = { width: 1280, height: 800 }
const phone = { width: 390, height: 844 }
const measures = ["Temperature", "Rain", "Air quality", "UV index"]
const hours = Array.from({ length: 24 }, (_, hour) => hour)

/** Where an hour is, as a share of the width. */
const placeOn = (hour: number) => 0.07 + (0.86 * hour) / 23

async function open(engine: Browser, moment: Moment, options: BrowserContextOptions = {}) {
  const site = await openSite(engine, moment, { viewport: phone, ...options })
  await skiesSettle(site.page)
  await numbers(site.page, "home").first().waitFor()
  await site.page.waitForFunction(() => !document.querySelector(".weather-number:disabled"))
  return site
}

/** What the markers look like in every frame, the city's first, for as long as `until` says. */
const watch = (page: Page, until: "once" | "settled") =>
  page.evaluate(async (until) => {
    const read = (line: HTMLElement) => {
      const box = (selector: string) => line.querySelector(selector)!.getBoundingClientRect()
      const all = line.getBoundingClientRect()
      const [dot, drop, label] = ["__dot", "__drop", "__label"].map((name) =>
        box(`.day-marker${name}`),
      ) as [DOMRect, DOMRect, DOMRect]
      const middle = { x: dot.left + dot.width / 2, y: dot.top + dot.height / 2 }

      // Halves the path until it is right above or below the dot, or as near as it gets.
      const path = line.querySelector<SVGPathElement>(".day-line__path path")!
      const matrix = path.getScreenCTM()!
      let [from, to] = [0, path.getTotalLength()]
      let point = path.getPointAtLength(0).matrixTransform(matrix)
      for (let halves = 0; halves < 24; halves++) {
        const half = (from + to) / 2
        point = path.getPointAtLength(half).matrixTransform(matrix)
        if (point.x < middle.x) from = half
        else to = half
      }
      const lifted = line.hasAttribute("data-lifted")
      const style = getComputedStyle(line.querySelector(".day-marker__drop")!)
      return {
        x: (middle.x - all.left) / all.width,
        /** From the line of the day, in pixels. */
        off: Math.hypot(point.x - middle.x, point.y - middle.y),
        lifted,
        glass: style.visibility === "visible" && style.display !== "none",
        drop: { left: drop.left - all.left, right: all.right - drop.right, top: drop.top },
        label: {
          left: label.left - all.left,
          right: all.right - label.right,
          top: label.top,
          bottom: label.bottom,
          text: line.querySelector<HTMLElement>(".day-marker__label")!.innerText.trim(),
        },
      }
    }
    const sky = document.querySelector<HTMLElement>('[data-side="home"] .sky-pane__sky')!
    const frames = []
    const start = performance.now()
    // As the site does, this counts no more than a tenth of a second for a frame that took longer.
    let clock = 0
    let last: number | null = null
    let moved = false
    let rested = 0
    for (;;) {
      const time = await new Promise<number>(requestAnimationFrame)
      clock += Math.min(100, time - (last ?? time))
      last = time
      const sides = [...document.querySelectorAll<HTMLElement>(".day-line")].map(read)
      const passing = document.documentElement.hasAttribute("data-passing")
      const sun = Number(getComputedStyle(sky).getPropertyValue("--sun-x"))
      const previous = frames.at(-1)
      frames.push({ time: clock, passing, sun, sides })
      if (until === "once") break
      const moving = passing || previous?.sides.some(({ x }, side) => x !== sides[side]?.x)
      moved ||= Boolean(moving)
      rested = moving || sides.some(({ glass }) => glass) ? 0 : rested + 1
      if ((moved && rested > 5) || performance.now() - start > 25_000) break
    }
    return frames
  }, until)
type Frames = Awaited<ReturnType<typeof watch>>

const look = async (page: Page) => (await watch(page, "once"))[0]!.sides

/** More than this between two pictures is a jump, as a share of the width, even in a slow browser. */
const JUMP = 0.15

/** The farthest that a marker goes from one picture to the next. */
const stride = (frames: Frames, side = 0) =>
  Math.max(
    ...frames
      .slice(1)
      .map(({ sides }, index) => Math.abs(sides[side]!.x - frames[index]!.sides[side]!.x)),
  )
/** When a marker got to its last place, in milliseconds, to within a pixel or so. */
const arrival = (frames: Frames, side = 0) => {
  const last = frames.at(-1)!.sides[side]!.x
  return frames.find((_, at) =>
    frames.slice(at).every(({ sides }) => Math.abs(sides[side]!.x - last) < 0.004),
  )!.time
}

/** It is on the line at every hour of every number, with its label at the top, inside its side. */
async function auditOnTheLine(
  engine: Browser,
  viewport: { width: number; height: number },
  visitor: Moment["visitor"],
) {
  const name = `${viewport.width} ${visitor} ${engine.browserType().name()}`
  const { page, errors, close } = await open(
    engine,
    { time: "14:50", weather: "partlyCloudy", visitor, theirs: "snow" },
    { viewport, reducedMotion: "reduce" },
  )
  for (const measure of measures) {
    await number(page, "home", measure).click()
    const [atNow] = await look(page)
    check(
      `now is at the exact time, ${measure} ${name}`,
      Math.abs(atNow!.x - placeOn(14 + 50 / 60)) < 0.003 && atNow!.off < 1,
      `${atNow!.x}, ${atNow!.off}`,
    )
    const seen = []
    for (const hour of hours) {
      const { x, y } = await placeOfHour(page, "home", hour)
      await page.mouse.move(x, y)
      await redraw(page)
      const sides = await look(page)
      seen.push(...sides)
      if (Math.abs(sides[0]!.x - placeOn(hour)) > 0.003) {
        check(`it is at the hour, ${hour} ${measure} ${name}`, false, String(sides[0]!.x))
      }
    }
    const worst = Math.max(...seen.map(({ off }) => off))
    check(`it never leaves the line, ${measure} ${name}`, worst < 1, `${worst} px`)
    check(
      `the label stays at the top, ${measure} ${name}`,
      new Set(seen.map(({ label }) => Math.round(label.top * 2))).size === 1 &&
        seen[0]!.label.top >= 4,
      String(seen[0]!.label.top),
    )
    check(
      `and on its side, ${measure} ${name}`,
      seen.every(({ label }) => label.left >= 0 && label.right >= 0),
    )
    check(
      `less motion, no glass, ${measure} ${name}`,
      seen.every(({ lifted, glass }) => !lifted && !glass),
    )
  }
  check(`no errors on the line, ${name}`, errors.length === 0, errors.join("; "))
  await close()
}

/** By finger, it rolls to the hour in step with the sky, as a drop of glass, and back again. */
async function auditRolling(engine: Browser, visitor: Moment["visitor"]) {
  const name = `${visitor} ${engine.browserType().name()}`
  const { page, errors, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor, theirs: "partlyCloudy" },
    { hasTouch: true },
  )
  await number(page, "home", "Temperature").tap()
  await page.waitForTimeout(1200)
  const tap = async (hour: number) => {
    const { x, y } = await placeOfHour(page, "home", hour)
    await page.touchscreen.tap(x, y)
  }
  const roll = async (act: () => Promise<unknown>) =>
    (await Promise.all([watch(page, "settled"), act()]))[0]

  // By day, the sun goes as evenly as the hours do.
  const day = await roll(() => tap(17))
  const progress = (places: readonly number[]) =>
    places.map((place) => (place - places[0]!) / (places.at(-1)! - places[0]!))
  const sun = progress(day.map(({ sun }) => sun))
  const apart = progress(day.map(({ sides }) => sides[0]!.x)).map((share, index) =>
    Math.abs(share - sun[index]!),
  )
  // Not exactly, because the clock of these checks moves on between the two within a frame.
  check(
    `it goes in step with the sun, ${name}`,
    Math.max(...apart) < 0.08,
    Math.max(...apart).toFixed(3),
  )

  const there = await roll(() => tap(22))
  const places = there.map(({ sides }) => sides[0]!.x)
  const [last] = there.at(-1)!.sides
  check(
    `it rolls on without turning back, ${name}`,
    places.every((x, index) => index === 0 || x >= places[index - 1]! - 1e-6) &&
      new Set(places).size > 12,
    `${new Set(places).size} places`,
  )
  check(`and without a jump, ${name}`, stride(there) < JUMP, stride(there).toFixed(2))
  const worst = Math.max(...there.flatMap(({ sides }) => sides.map(({ off }) => off)))
  check(`always on the line, ${name}`, worst < 1.5, `${worst} px`)
  check(
    `it arrives at the hour, ${name}`,
    Math.abs(last!.x - placeOn(22)) < 0.003 && last!.label.text.includes("at 10 PM"),
    `${last!.x} ${last!.label.text}`,
  )
  const halfway = there.filter(({ sides }) => sides[0]!.x > 0.75 && sides[0]!.x < 0.85)
  check(
    `it is glass on the way, and a dot at the end, ${name}`,
    halfway.length > 0 &&
      halfway.every(({ sides }) => sides[0]!.lifted && sides[0]!.glass) &&
      !last!.lifted &&
      !last!.glass,
  )
  const told = [...new Set(there.map(({ sides }) => sides[0]!.label.text))]
  check(
    `the label counts through the hours, ${name}`,
    told.length >= 4 && told.some((text) => text.includes("at 8 PM")),
    told.join(),
  )
  const reach = there.flatMap(({ sides }) => sides.map(({ drop, label }) => ({ drop, label })))
  check(
    `the drop stays out of the label, ${name}`,
    reach.every(({ drop, label }) => drop.top > label.bottom - 4),
    String(Math.min(...reach.map(({ drop, label }) => drop.top - label.bottom))),
  )

  const turned = await roll(async () => {
    await tap(23)
    await page.waitForTimeout(150)
    await tap(4)
    await page.waitForTimeout(600)
    await tap(18)
  })
  check(`it turns around without a jump, ${name}`, stride(turned) < JUMP, stride(turned).toFixed(2))
  check(
    `and still ends at the last hour, ${name}`,
    Math.abs(turned.at(-1)!.sides[0]!.x - placeOn(18)) < 0.003,
  )

  const back = await roll(() => page.locator("button.day-marker__label").first().tap())
  const [home] = back.at(-1)!.sides
  check(
    `letting go rolls it back to now, ${name}`,
    Math.abs(home!.x - placeOn(14 + 20 / 60)) < 0.01 &&
      home!.label.text.endsWith("now") &&
      stride(back) < JUMP &&
      !home!.glass,
    `${home!.x} ${home!.label.text} ${stride(back)}`,
  )
  // Another number opens with the marker in its place, not on its way to it.
  await number(page, "home", "Rain").tap()
  const [fresh] = await look(page)
  check(`another number has it on its own line, ${name}`, fresh!.off < 1 && !fresh!.lifted)
  check(`no errors while rolling, ${name}`, errors.length === 0, errors.join("; "))
  await close()
}

/** A mouse holds the drop over the line like a magnifier, and a click puts it down there. */
async function auditHolding(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor: "newYork" },
    { viewport: laptop },
  )
  await number(page, "home", "Temperature").click()
  await page.waitForTimeout(1200)
  check(
    `a dot until it is needed, ${name}`,
    (await look(page)).every(({ glass }) => !glass),
  )
  const target = await placeOfHour(page, "home", 20)
  await page.mouse.move(target.x, target.y)
  await page.waitForTimeout(900)
  const held = await look(page)
  check(
    `it follows the mouse, and stays in its hand, ${name}`,
    held.every(({ lifted, glass }) => lifted && glass) &&
      Math.abs(held[0]!.x - placeOn(20)) < 0.003,
    JSON.stringify(held.map(({ x, lifted, glass }) => [x, lifted, glass])),
  )
  const [put] = await Promise.all([watch(page, "settled"), page.mouse.click(target.x, target.y)])
  const strayed = Math.max(...put.map(({ sides }) => Math.abs(sides[0]!.x - placeOn(20))))
  check(`a click puts it down right there, ${name}`, strayed < 0.003, String(strayed))
  check(`as a dot, ${name}`, !put.at(-1)!.sides[0]!.glass)
  check(`while the sky goes there, ${name}`, put.filter(({ passing }) => passing).length > 10)

  await Promise.all([watch(page, "settled"), page.keyboard.press("Escape")])
  await number(page, "home", "Temperature").click()
  await page.mouse.move(target.x, target.y)
  await page.waitForTimeout(700)
  const [left] = await Promise.all([watch(page, "settled"), page.mouse.move(640, 790)])
  check(
    `leaving brings it back to now quickly, ${name}`,
    Math.abs(left.at(-1)!.sides[0]!.x - placeOn(14 + 20 / 60)) < 0.01 && arrival(left) < 900,
    `${arrival(left).toFixed()} ms`,
  )
  await close()
}

/** The hours that are over are fainter: all of yesterday, and nothing of tomorrow. */
async function auditFading(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor: "newYork" },
    { viewport: laptop, reducedMotion: "reduce" },
  )
  await number(page, "home", "Temperature").click()
  /** How dark the line is at an hour: from 0 for nothing to 1 for black. */
  const darkness = async (side: Side, hour: number) => {
    const { x } = await placeOfHour(page, side, hour)
    const box = (await pane(page, side).locator(".day-line").boundingBox())!
    const clip = { x: Math.round(x) - 2, y: box.y - 2, width: 5, height: box.height + 4 }
    const reds = await readReds(
      page,
      clip,
      `.sky-hero { background: #ffffff !important }
       .sky-hero *, .sheet { visibility: hidden !important }
       .sky-pane__line { --sky-ink: #000000 !important }
       .day-line__path, .day-line__path * { visibility: visible !important }`,
    )
    return 1 - Math.min(...reds) / 255
  }
  const faint = (value: number) => value > 0.25 && value < 0.45
  const strong = (value: number) => value > 0.75
  const read = async (side: Side, hours: readonly number[]) => {
    const values = []
    for (const hour of hours) values.push(await darkness(side, hour))
    return values
  }
  const say = (values: readonly number[]) => values.map((value) => value.toFixed(2)).join()

  const today = await read("home", [2, 13, 16, 22])
  check(
    `the line is fainter up to now, ${name}`,
    today.slice(0, 2).every(faint) && today.slice(2).every(strong),
    say(today),
  )
  const pin = async (side: Side, hour: number) => {
    const { x, y } = await placeOfHour(page, side, hour)
    await page.mouse.click(x, y)
    await redraw(page)
  }
  await pin("home", 20)
  const later = await read("home", [13, 16])
  check(`pinning another hour doesn't change that, ${name}`, faint(later[0]!) && strong(later[1]!))
  await pin("home", 10)
  const yesterday = await read("visitor", [2, 20])
  check(`yesterday is over, ${name}`, yesterday.every(faint), say(yesterday))
  // From their night to the evening after it, which is the next morning in the city.
  await pin("home", 15)
  await pin("visitor", 20)
  const tomorrow = await read("home", [2, 20])
  check(
    `and tomorrow is yet to come, ${name}`,
    tomorrow.every(strong),
    `${say(tomorrow)} ${(await labels(page)).join()}`,
  )
  await close()
}

/** In a place half an hour off, a full hour in the city is between two hours. */
async function auditBetweenHours(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor: "mumbai" },
    { reducedMotion: "reduce" },
  )
  await number(page, "home", "Temperature").click()
  const { x, y } = await placeOfHour(page, "home", 21)
  await page.mouse.click(x, y)
  const [, theirs] = await look(page)
  check(
    `half past seven is halfway, ${name}`,
    Math.abs(theirs!.x - placeOn(19.5)) < 0.003 &&
      theirs!.off < 1 &&
      theirs!.label.text.includes("7:30 PM"),
    `${theirs!.x} ${theirs!.label.text}`,
  )
  await close()
}

/** The label wears the colors of the open number, and the drop is solid for those who need that. */
async function auditColors(engine: Browser) {
  const name = engine.browserType().name()
  for (const [time, contrast] of [
    ["12:00", "no-preference"],
    ["21:00", "more"],
  ] as const) {
    const { page, close } = await open(
      engine,
      { time, weather: "clear" },
      { viewport: laptop, contrast },
    )
    await number(page, "home", "Temperature").click()
    await page.waitForTimeout(600)
    const colors = await page.evaluate(() =>
      [".day-marker__label", ".weather-number[aria-pressed='true']", ".day-marker__drop"].map(
        (selector) => {
          const { backgroundColor, color } = getComputedStyle(document.querySelector(selector)!)
          return { backgroundColor, color }
        },
      ),
    )
    const [label, pressed, drop] = colors
    check(
      `the label looks like the open number, ${time} ${name}`,
      label!.backgroundColor === pressed!.backgroundColor && label!.color === pressed!.color,
      JSON.stringify(colors),
    )
    check(
      `the glass is ${contrast === "more" ? "solid" : "clear"}, ${time} ${name}`,
      drop!.backgroundColor.startsWith("rgb(") === (contrast === "more"),
      drop!.backgroundColor,
    )
    await close()
  }
}

/** On every screen, the drop is whole and next to its label, also at both ends of the day. */
async function auditRoom(
  engine: Browser,
  [width, height]: readonly [number, number],
  visitor: Moment["visitor"],
) {
  const name = `${width}x${height} ${visitor} ${engine.browserType().name()}`
  const { page, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor },
    { viewport: { width, height } },
  )
  await number(page, "home", "Temperature").click()
  for (const hour of [0, 15, 23]) {
    const { x, y } = await placeOfHour(page, "home", hour)
    await page.mouse.move(x, y)
    await page.waitForTimeout(700)
    const sides = await look(page)
    check(
      `the drop has room, ${hour} ${name}`,
      sides.every(
        ({ glass, drop, label }) =>
          glass && drop.left >= 0 && drop.right >= 0 && drop.top > label.bottom - 5,
      ),
      JSON.stringify(sides.map(({ glass, drop, label }) => ({ glass, drop, label }))),
    )
  }
  await close()
}

export function markerAudits(engine: Browser, screens: readonly [number, number][]) {
  return [
    () => auditOnTheLine(engine, laptop, "newYork"),
    () => auditOnTheLine(engine, phone, "nearby"),
    () => auditRolling(engine, "nearby"),
    () => auditRolling(engine, "newYork"),
    () => auditHolding(engine),
    () => auditFading(engine),
    () => auditBetweenHours(engine),
    () => auditColors(engine),
    ...screens.flatMap((screen) =>
      (["nearby", "newYork"] as const).map((visitor) => () => auditRoom(engine, screen, visitor)),
    ),
  ]
}
