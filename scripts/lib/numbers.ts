import type { Browser, Page } from "@playwright/test"

import { openSite } from "./browser.ts"
import type { Moment } from "./browser.ts"
import { readReds, redraw } from "./pixels.ts"
import { check } from "./report.ts"
import { labels, number, numbers, pane, placeOfHour, skiesSettle, words } from "./sky.ts"
import type { Side } from "./sky.ts"

const all = ["Temperature", "Rain", "Air quality", "UV index"]
const texts = async (page: Page, side: Side) =>
  (await numbers(page, side).allTextContents()).join(", ")
const ready = async (page: Page) => {
  await skiesSettle(page)
  await numbers(page, "home").first().waitFor()
}

/** The right numbers, on the scales that the visitor is used to. */
async function auditScales(engine: Browser) {
  const name = engine.browserType().name()
  for (const [visitor, home, theirs] of [
    ["newYork", "93° Temperature, 0% Rain, 78 Air quality, 8 UV index", /, 55 Air.*, 0 UV/],
    ["berlin", "34° Temperature, 0% Rain, 44 Air quality, 8 UV index", /, 2[45] Air.*, 0 UV/],
    ["hanoi", "34° Temperature, 0% Rain, 78 Air quality, 8 UV index", /, 55 Air.*, 1 UV/],
  ] as const) {
    const label = `${visitor} ${name}`
    const { page, errors, close } = await openSite(engine, {
      time: "14:00",
      weather: "clear",
      visitor,
      theirs: "snow",
    })
    await ready(page)
    await page.waitForFunction(() => !document.querySelector(".weather-number:disabled"))
    check(
      `the city's numbers, ${label}`,
      (await texts(page, "home")) === home,
      await texts(page, "home"),
    )
    check(
      `their numbers, ${label}`,
      theirs.test(await texts(page, "visitor")),
      await texts(page, "visitor"),
    )
    const everything = await page.locator("body").evaluate((body) => body.textContent)
    check(`no wind or humidity anywhere, ${label}`, !/wind|humid/i.test(everything ?? ""))
    check(`no errors with the numbers, ${label}`, errors.length === 0, errors.join("; "))
    await close()
  }
}

/** The air comes from another service. Nothing else waits for it, and nothing moves for it. */
async function auditLateAir(engine: Browser) {
  const name = engine.browserType().name()
  let arrive = () => {}
  const air = new Promise<void>((resolve) => (arrive = resolve))
  const moment = { time: "14:00", weather: "clear", visitor: "berlin", theirs: "snow" } as const
  const { page, close } = await openSite(engine, { ...moment, air }, { reducedMotion: "reduce" })
  await ready(page)
  const boxes = () =>
    page
      .locator(".weather-number, .place-weather__detail, .sky-pane__sky")
      .evaluateAll((parts) => JSON.stringify(parts.map((part) => part.getBoundingClientRect())))
  const unknown = number(page, "home", "Air quality")
  const before = await boxes()
  check(
    `the other numbers don't wait for the air, ${name}`,
    (await texts(page, "home")) === "34° Temperature, 0% Rain, – Air quality, 8 UV index",
    await texts(page, "home"),
  )
  check(`which can't be pressed until it is there, ${name}`, await unknown.isDisabled())
  arrive()
  await page.waitForFunction(() => !document.querySelector(".weather-number:disabled"))
  check(`nothing moves when it arrives, ${name}`, (await boxes()) === before)
  await unknown.click()
  check(
    `and then it has its lines, ${name}`,
    /^44 now,2[45] now$/.test((await labels(page)).join()),
    (await labels(page)).join(),
  )
  await close()

  const failed = await openSite(engine, { ...moment, air: "failure" }, { reducedMotion: "reduce" })
  await ready(failed.page)
  await failed.page.waitForTimeout(300)
  check(
    `without the air there is a dash, ${name}`,
    (await number(failed.page, "home", "Air quality").textContent())!.startsWith("–"),
  )
  await number(failed.page, "home", "UV index").click()
  check(
    `and the rest works, ${name}`,
    (await labels(failed.page)).join() === "8 now,0 now",
    (await labels(failed.page)).join(),
  )
  check(`without errors, ${name}`, failed.errors.length === 0, failed.errors.join("; "))
  await failed.close()
}

/** An hour that was chosen stays, whichever number is looked at, until the visitor lets go of it. */
async function auditPinning(engine: Browser, by: "finger" | "mouse") {
  const name = `by ${by} ${engine.browserType().name()}`
  const byFinger = by === "finger"
  const { page, close } = await openSite(
    engine,
    { time: "14:00", weather: "clear", visitor: "berlin", theirs: "snow" },
    {
      viewport: byFinger ? { width: 390, height: 664 } : { width: 1280, height: 800 },
      hasTouch: byFinger,
      reducedMotion: "reduce",
    },
  )
  await ready(page)
  await page.waitForFunction(() => !document.querySelector(".weather-number:disabled"))
  const press = (x: number, y: number) =>
    byFinger ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
  const touch = async (measure: string) => {
    const box = (await number(page, "home", measure).boundingBox())!
    await press(box.x + box.width / 2, box.y + box.height / 2)
  }
  const choose = async (hour: number) => {
    const { x, y } = await placeOfHour(page, "home", hour)
    await press(x, y)
  }
  /** What the labels say after the number, in the city and in Berlin, where it is 6 hours earlier. */
  const both = async (mine: string, theirs = mine) => {
    const shown = await labels(page)
    return shown.length === 2 && shown[0]!.endsWith(mine) && shown[1]!.endsWith(theirs)
  }
  const back = page.getByRole("button", { name: /at .* [AP]M, back to now$/ })

  await touch("Temperature")
  check(`nothing to let go of at first, ${name}`, (await back.count()) === 0)
  await choose(15)
  check(
    `a press chooses an hour, ${name}`,
    await both("at 3 PM", "at 9 AM"),
    (await labels(page)).join(),
  )
  check(`and it can be let go of, ${name}`, (await back.count()) === 2)
  for (const measure of [...all.slice(1), "Temperature"]) {
    await touch(measure)
    check(
      `the hour stays for another number, ${measure} ${name}`,
      (await both("at 3 PM", "at 9 AM")) && (await words(page, "home")).includes("3 PM, "),
      (await labels(page)).join(),
    )
  }

  if (!byFinger) {
    const { x, y } = await placeOfHour(page, "home", 6)
    await page.mouse.move(x, y)
    check(`pointing elsewhere doesn't change it, ${name}`, await both("at 3 PM", "at 9 AM"))
    await page.mouse.move(640, 790)
    check(`nor does leaving the sky, ${name}`, await both("at 3 PM", "at 9 AM"))
  }
  await choose(9)
  check(
    `another press moves it, ${name}`,
    await both("at 9 AM", "at 3 AM"),
    (await labels(page)).join(),
  )

  const label = (await pane(page, "home").locator(".day-marker__label").boundingBox())!
  const middle = { x: label.x + label.width / 2, y: label.y + label.height / 2 }
  const reach = await page.evaluate(
    ({ x, y }) =>
      [-21, 0, 21].every((off) =>
        Boolean(document.elementFromPoint(x, y + off)?.closest("button.day-marker__label")),
      ),
    middle,
  )
  check(`the label is easy to hit, ${name}`, reach)
  await press(middle.x, middle.y)
  check(
    `pressing it goes back to now, with the number still open, ${name}`,
    await both("now"),
    (await labels(page)).join(),
  )

  // The label comes up right where the press was, and must not take it for its own.
  await press(middle.x, middle.y)
  check(
    `a press where the label comes up chooses an hour as well, ${name}`,
    await both("AM"),
    (await labels(page)).join(),
  )

  await choose(15)
  await touch("Temperature")
  check(`closing the number lets go of the hour, ${name}`, (await labels(page)).length === 0)
  await touch("UV index")
  check(`so the next one starts at now, ${name}`, await both("now"), (await labels(page)).join())

  if (!byFinger) {
    await choose(15)
    await page.keyboard.press("Escape")
    await touch("UV index")
    check(`Escape lets go of it too, ${name}`, await both("now"))
  }
  await close()
}

/** A mouse reads every hour on its way, and the label never gets in between. */
async function auditPointing(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await openSite(
    engine,
    { time: "14:00", weather: "clear", visitor: "berlin", theirs: "snow" },
    { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" },
  )
  await ready(page)
  await number(page, "home", "UV index").click()
  const { y } = (await pane(page, "home").locator(".day-marker__label").boundingBox())!
  let hits = 0
  const read: string[] = []
  for (let hour = 0; hour < 24; hour++) {
    const { x } = await placeOfHour(page, "home", hour)
    await page.mouse.move(x, y + 8)
    await redraw(page)
    read.push((await labels(page))[0]!.replace(/^\d+ at /, ""))
    hits += await page.evaluate(
      ([x, y]) => Number(!document.elementFromPoint(x!, y!)!.matches(".sky-hero__surface")),
      [x, y + 8],
    )
  }
  check(
    `pointing reads every hour, ${name}`,
    new Set(read).size === 24 && read[0] === "12 AM" && read[23] === "11 PM",
    read.join(),
  )
  check(`and the label is never under the pointer, ${name}`, hits === 0, String(hits))
  check(
    `pointing pins nothing, ${name}`,
    (await page.locator("button.day-marker__label").count()) === 0,
  )
  await close()
}

/** An hour chosen with the arrow keys stays as well. */
async function auditByKeyboard(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await openSite(
    engine,
    { time: "14:00", weather: "clear" },
    { reducedMotion: "reduce" },
  )
  await ready(page)
  await number(page, "home", "Temperature").focus()
  await page.keyboard.press("Enter")
  await page.keyboard.press("ArrowRight")
  await number(page, "home", "UV index").focus()
  await page.keyboard.press("Enter")
  check(
    `an hour from the keyboard stays, ${name}`,
    (await labels(page)).join() === "6 at 3 PM",
    (await labels(page)).join(),
  )
  const said = await page.locator(".sky-hero > [aria-live]").innerText()
  check(`and is said aloud, ${name}`, said === "UV index: 6 at 3 PM in Ho Chi Minh City", said)
  await close()
}

/** The words of any number fit in the room that is kept for them, so the horizon stays where it is. */
async function auditWords(
  engine: Browser,
  [width, height]: readonly [number, number],
  world: Omit<Moment, "time">,
) {
  const label = `${world.weather} ${world.visitor} ${width}x${height} ${engine.browserType().name()}`
  const { page, close } = await openSite(
    engine,
    { time: "12:05", ...world },
    { viewport: { width, height }, reducedMotion: "reduce" },
  )
  await ready(page)
  await page.waitForFunction(() => !document.querySelector(".weather-number:disabled"))
  const layout = () =>
    page.evaluate(() => {
      const box = (element: Element) => element.getBoundingClientRect()
      return {
        horizon: [...document.querySelectorAll(".sky-pane__sky")].map((sky) => box(sky).bottom),
        // From the words down to the numbers, or beside them on a phone on its side.
        clear: [...document.querySelectorAll(".place-weather")].every((place) => {
          const [words, tiles] = [".place-weather__detail", ".place-weather__numbers"].map((part) =>
            box(place.querySelector(part)!),
          )
          return words!.bottom <= tiles!.top + 0.5 || words!.right <= tiles!.left
        }),
        inside: [...document.querySelectorAll(".day-marker__label")].every((part) => {
          const [tag, line] = [box(part), box(part.parentElement!)]
          return tag.left >= line.left && tag.right <= line.right && tag.top >= 0
        }),
      }
    })
  const { horizon } = await layout()
  for (const measure of ["Air quality", "UV index"]) {
    await number(page, "home", measure).click()
    const { x, y } = await placeOfHour(page, "home", 12)
    for (const time of ["now", "noon"]) {
      if (time === "noon") await page.mouse.click(x, y)
      const after = await layout()
      check(
        `the words of ${measure} push nothing, ${time} ${label}`,
        after.horizon.join() === horizon.join() && after.clear,
        `${horizon.join()} then ${after.horizon.join()}, ${await words(page, "home")}`,
      )
      check(`its label has room, ${time} ${label}`, after.inside)
    }
  }
  await close()
}

/** As many rings as the UV index says, counted in a picture, and only where they belong. */
async function auditRings(engine: Browser) {
  const name = engine.browserType().name()
  const plain =
    ".letters, .letters-on-sun, .day-line, .sky-canvas { visibility: hidden !important }"
  const without = `${plain} .sun-halo { visibility: hidden !important }`
  for (const [time, weather, count] of [
    ["12:00", "clear", 9],
    ["12:00", "worst", 16],
    ["12:00", "snow", 1],
    ["21:00", "clear", 0],
  ] as const) {
    const { page, close } = await openSite(
      engine,
      { time, weather },
      { viewport: { width: 1440, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" },
    )
    await ready(page)
    await number(page, "home", "UV index").click()
    const sun = (await pane(page, "home").locator(".sun").boundingBox())!
    // From the edge of the sun to the right, one pixel high.
    const clip = {
      x: Math.round(sun.x + sun.width + 2),
      y: Math.round(sun.y + sun.height / 2),
      width: 400,
      height: 1,
    }
    const reds = await readReds(page, clip, plain)
    const dark = await readReds(page, clip, without)
    const lit = reds.map((red, index) => red - dark[index]! > 12)
    const found = lit.filter((on, index) => on && !lit[index - 1]).length
    check(
      `${count} rings can be counted, ${weather} ${time} ${name}`,
      found === count,
      String(found),
    )
    await close()
  }

  // The sun is about to set, and the other half is in the dark.
  const { page, close } = await openSite(
    engine,
    { time: "17:20", weather: "worst", visitor: "newYork" },
    { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" },
  )
  await ready(page)
  await number(page, "home", "UV index").click()
  // A click would take the sun there.
  const { x, y } = await placeOfHour(page, "home", 12)
  await page.mouse.move(x, y)
  const horizon = await pane(page, "home")
    .locator(".sky-pane__sky")
    .evaluate((sky) => Math.ceil(sky.getBoundingClientRect().bottom))
  const same = async (clip: { x: number; y: number; width: number; height: number }) =>
    (await readReds(page, clip, plain)).join() === (await readReds(page, clip, without)).join()
  check(
    `the rings show above the horizon, ${name}`,
    !(await same({ x: 200, y: horizon - 200, width: 190, height: 199 })),
  )
  check(`and not below it, ${name}`, await same({ x: 196, y: horizon, width: 194, height: 40 }))
  await close()
}

/** More specks the worse the air is. WebKit has no graphics here, and shows only the haze. */
async function auditDust(engine: Browser) {
  const shares: number[] = []
  for (const weather of ["clear", "frost", "worst"] as const) {
    const { page, close } = await openSite(
      engine,
      { time: "14:00", weather },
      { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" },
    )
    await page.locator(".sky-canvas[data-ready]").waitFor()
    await ready(page)
    await page.waitForTimeout(1200)
    const clip = { x: 0, y: 0, width: 400, height: 250 }
    const specks = ".sky-mist, .day-line, .sky-pane { visibility: hidden !important }"
    const clean = await readReds(page, clip, specks)
    await number(page, "home", "Air quality").click()
    await page.waitForTimeout(300)
    const dusty = await readReds(page, clip, specks)
    shares.push(
      clean.filter((red, index) => Math.abs(red - dusty[index]!) > 8).length / clean.length,
    )
    await close()
  }
  const [moderate, unhealthy, hazardous] = shares as [number, number, number]
  check(
    "there are more specks the worse the air is",
    moderate > 0 && moderate < 0.005 && unhealthy > 2 * moderate && hazardous > 2 * unhealthy,
    shares.map((share) => `${(share * 100).toFixed(2)}%`).join(", "),
  )
}

export function numberAudits(engine: Browser, screens: readonly [number, number][]) {
  const chromium = engine.browserType().name() === "chromium"
  return [
    () => auditScales(engine),
    () => auditLateAir(engine),
    () => auditPinning(engine, "finger"),
    () => auditPinning(engine, "mouse"),
    () => auditPointing(engine),
    () => auditByKeyboard(engine),
    () => auditRings(engine),
    ...(chromium ? [() => auditDust(engine)] : []),
    ...screens.flatMap((screen) => [
      () => auditWords(engine, screen, { weather: "rain", visitor: "longName" }),
      () => auditWords(engine, screen, { weather: "worst", visitor: "berlin" }),
      () => auditWords(engine, screen, { weather: "rain", visitor: "nearby" }),
    ]),
  ]
}
