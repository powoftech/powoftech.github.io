import type { Browser, Page } from "@playwright/test"

import { openSite } from "./browser.ts"
import type { Moment, Visitor } from "./browser.ts"
import { readReds, redraw } from "./pixels.ts"
import { check } from "./report.ts"
import { labels, number, numbers, placeOfHour, skiesSettle, words } from "./sky.ts"
import type { Side } from "./sky.ts"

/** Pinning an hour takes both skies there, and the page with them. */

const phone = { width: 390, height: 844 }

async function open(engine: Browser, moment: Moment, options = {}) {
  const site = await openSite(engine, moment, { viewport: phone, ...options })
  await skiesSettle(site.page)
  await numbers(site.page, "home").first().waitFor()
  return site
}

const pinHour = async (page: Page, side: Side, hour: number) => {
  const { x, y } = await placeOfHour(page, side, hour)
  await page.mouse.click(x, y)
}

/** Everything that depends on the time: both skies, the page, the browser's toolbar and its tab. */
const readLook = (page: Page) =>
  page.evaluate(() => {
    const look: Record<string, string> = {}
    const read = (selector: string, names: readonly string[]) => {
      const element = document.querySelector(selector)
      if (!element) return
      const style = getComputedStyle(element)
      for (const name of names) look[`${selector} ${name}`] = style.getPropertyValue(name).trim()
    }
    const sky = ["--sky-zenith", "--sky-middle", "--sky-horizon", "--sky-ink", "--sky-shade"]
    const sun = ["--sun-x", "--sun-y", "--daylight", "--sunshine", "--starlight"]
    for (const side of ["home", "visitor"]) {
      read(`.sky-backdrop[data-side="${side}"]`, sky)
      read(`.sky-pane[data-side="${side}"] .sky-pane__sky`, [...sky, ...sun])
      read(`.sky-pane[data-side="${side}"] .sky-pane__words`, ["--sky-ink", "--sky-shade"])
    }
    const page = ["--sheet", "--label", "--label-secondary", "--accent", "--separator", "--fill"]
    read(":root", [...sky, ...sun, ...page, "--tint-zenith", "--tint-middle", "--tint-horizon"])
    read("body", ["background-color"])
    look.toolbar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content
    look.tab = decodeURIComponent(
      document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')!.href,
    )
    return look
  })

/** The same but for what a second of time and rounding can change. */
function differences(first: Record<string, string>, second: Record<string, string>) {
  // Colors come as #rrggbb or rgb(…), and everything else has numbers from 0 to 1.
  const channels = (text: string) =>
    text
      .replace(/#([\da-f]{6})/gi, (_, hex: string) =>
        [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).join(" "),
      )
      .match(/-?\d+(\.\d+)?/g)
      ?.map(Number) ?? []
  return [...new Set([...Object.keys(first), ...Object.keys(second)])].filter((name) => {
    const [mine, theirs] = [channels(first[name] ?? ""), channels(second[name] ?? "")]
    const close = mine.every((value, index) => {
      const spread = Math.abs(value - theirs[index]!)
      return spread <= (Math.abs(value) > 1 ? 2 : 0.01)
    })
    return mine.length !== theirs.length || !close
  })
}

/** A pinned hour looks exactly as the page does when it is opened at that time. */
async function auditSameAsThen(
  engine: Browser,
  world: Omit<Moment, "time">,
  hour: number,
  colorScheme: "light" | "dark",
) {
  const label = `${hour}:00 ${world.weather} ${world.visitor} ${colorScheme} ${engine.browserType().name()}`
  const options = { colorScheme, reducedMotion: "reduce" }
  const time = `${String(hour).padStart(2, "0")}:00`
  const [now, then] = await Promise.all([
    open(engine, { time: "14:20", ...world }, options),
    open(engine, { time, ...world }, options),
  ])
  const today = await readLook(now.page)
  await number(now.page, "home", "Rain").click()
  await pinHour(now.page, "home", hour)
  await redraw(now.page)
  const [pinned, opened] = [await readLook(now.page), await readLook(then.page)]
  check(
    `the pinned hour looks like that hour, ${label}`,
    differences(pinned, opened).length === 0,
    differences(pinned, opened)
      .map((name) => `${name} is ${pinned[name]} and not ${opened[name]}`)
      .join("; ")
      .slice(0, 600),
  )
  // By day, only the sun is somewhere else.
  const changes = differences(pinned, today).length
  check(`which is another look than before, ${label}`, changes > (hour === 9 ? 1 : 20))

  if (engine.browserType().name() === "chromium") {
    await number(then.page, "home", "Rain").click()
    await Promise.all(
      [now, then].map(({ page }) => page.locator(".sky-canvas[data-ready]").waitFor()),
    )
    // Both skies above the name, without what is written on them.
    const clip = { x: 0, y: 0, width: phone.width, height: 300 }
    const [mine, theirs] = await Promise.all(
      [now, then].map(({ page }) => readReds(page, clip, ".day-line { display: none !important }")),
    )
    const other = mine!.filter((red, index) => Math.abs(red - theirs![index]!) > 12).length
    check(
      `with the same sun, moon, stars and clouds, ${label}`,
      other / mine!.length < 0.002,
      `${((other / mine!.length) * 100).toFixed(2)}% differs`,
    )
  }

  await now.page.keyboard.press("Escape")
  await redraw(now.page)
  const back = differences(await readLook(now.page), today)
  check(`and closing the number brings now back, ${label}`, back.length === 0, back.join())
  check(`no errors from the pinned hour, ${label}`, now.errors.length === 0, now.errors.join("; "))
  await Promise.all([now.close(), then.close()])
}

/** Notes every frame until time has stopped running and the page has caught up. */
const watchTravel = (page: Page) =>
  page.evaluate(async () => {
    const root = document.documentElement
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')!
    const sky = getComputedStyle(document.querySelector('.sky-backdrop[data-side="home"]')!)
    const styles = getComputedStyle(root)
    const frames = []
    const start = performance.now()
    // As the site does, this counts no more than a tenth of a second for a frame that took longer.
    let clock = 0
    let last: number | null = null
    let icons = 0
    const watcher = new MutationObserver((changes) => (icons += changes.length))
    watcher.observe(icon, { attributes: true, attributeFilter: ["href"] })
    let started = false
    let rested = 0
    while ((!started || rested < 5) && performance.now() - start < 25_000) {
      const time = await new Promise<number>(requestAnimationFrame)
      clock += Math.min(100, time - (last ?? time))
      last = time
      const passing = root.hasAttribute("data-passing")
      const gliding = root.getAnimations().length > 0
      started ||= passing
      rested = passing || gliding ? 0 : rested + 1
      frames.push({
        time: clock,
        passing,
        x: Number(sky.getPropertyValue("--sun-x")),
        horizon: sky.getPropertyValue("--sky-horizon"),
        sheet: styles.getPropertyValue("--sheet"),
      })
    }
    watcher.disconnect()
    return { frames, icons }
  })

/** More than this between two pictures is a jump, as a share of the width, even in a slow browser. */
const JUMP = 0.15

/** Time runs to the hour and back, through everything in between. */
async function auditTimeLapse(engine: Browser) {
  const name = engine.browserType().name()
  const { page, errors, close } = await open(engine, {
    time: "14:00",
    weather: "clear",
    visitor: "newYork",
  })
  await number(page, "home", "Temperature").click()
  await page.waitForTimeout(1200)
  const before = await readLook(page)

  const travel = async (act: () => Promise<unknown>) => {
    const [{ frames, icons }] = await Promise.all([watchTravel(page), act()])
    const way = frames.filter(({ passing }) => passing)
    return { frames, icons, way, seconds: (way.at(-1)!.time - way[0]!.time) / 1000 }
  }
  /** The farthest that the sun goes from one picture to the next. */
  const stride = ({ way }: Awaited<ReturnType<typeof travel>>) =>
    Math.max(...way.slice(1).map(({ x }, index) => Math.abs(x - way[index]!.x)))
  const reds = ({ way }: Awaited<ReturnType<typeof travel>>) =>
    way.some(({ horizon }) => {
      const [red, green, blue] = horizon.match(/\d+/g)!.map(Number) as [number, number, number]
      return red > green + 60 && red > blue
    })

  const there = await travel(() => pinHour(page, "home", 21))
  const places = there.way.map(({ x }) => x)
  check(
    `the sun moves on without ever turning back, ${name}`,
    places.every((x, index) => index === 0 || x >= places[index - 1]!) && new Set(places).size > 15,
    `${new Set(places).size} places`,
  )
  check(`and never jumps, ${name}`, stride(there) < JUMP, stride(there).toFixed(2))
  check(`the sky passes through the sunset, ${name}`, reds(there))
  check(
    `it takes two to three seconds, ${name}`,
    there.seconds > 1.4 && there.seconds < 3.5,
    `${there.seconds.toFixed(1)} s`,
  )
  check(`the tab gets one new icon, ${name}`, there.icons === 1, String(there.icons))
  check(
    `the page follows at the end, ${name}`,
    new Set(there.way.map(({ sheet }) => sheet)).size === 1 &&
      there.frames.at(-1)!.sheet !== there.way[0]!.sheet,
  )

  const back = await travel(() => page.locator("button.day-marker__label").first().click())
  check(`and it all runs backward to now, ${name}`, reds(back) && back.icons === 1)
  const returned = differences(await readLook(page), before)
  check(`which looks as it did, ${name}`, returned.length === 0, returned.join())

  // Somebody who changes their mind halfway.
  const turned = await travel(async () => {
    await pinHour(page, "home", 23)
    await page.waitForTimeout(500)
    await pinHour(page, "home", 2)
  })
  check(
    `it can turn around without a jump, ${name}`,
    stride(turned) < JUMP,
    stride(turned).toFixed(2),
  )
  check(
    `and arrives at the last hour, ${name}`,
    (await labels(page))[0]!.endsWith("at 2 AM") && turned.frames.at(-1)!.x < 0.1,
    `${(await labels(page))[0]} ${turned.frames.at(-1)!.x}`,
  )
  check(`no errors on the way, ${name}`, errors.length === 0, errors.join("; "))
  await close()
}

/** Pointing with a mouse only reads the numbers. */
async function auditPointingChangesNoSky(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await open(
    engine,
    { time: "14:00", weather: "clear", visitor: "berlin" },
    { reducedMotion: "reduce" },
  )
  await number(page, "home", "Temperature").click()
  await redraw(page)
  const before = await readLook(page)
  const { x, y } = await placeOfHour(page, "home", 22)
  await page.mouse.move(x, y)
  await redraw(page)
  const changed = differences(await readLook(page), before)
  check(
    `pointing reads the hour and leaves the sky alone, ${name}`,
    (await labels(page))[0]!.endsWith("at 10 PM") && changed.length === 0,
    `${(await labels(page)).join()} ${changed.join()}`,
  )
  await number(page, "home", "Temperature").focus()
  await page.keyboard.press("ArrowRight")
  await redraw(page)
  const later = await readLook(page)
  check(`the arrow keys take it along, ${name}`, differences(later, before).length > 20)
  await close()
}

/** What both sides say about one moment, when 20 past 2 in the afternoon is now. */
const sameMoments: readonly (readonly [
  visitor: Visitor,
  side: Side,
  hour: number,
  mine: string,
  theirs: string,
])[] = [
  ["newYork", "home", 21, "I’m in 9 PM", "You’re near 9 AM"],
  ["newYork", "home", 3, "I’m in 3 AM", "Yesterday in 3 PM"],
  ["newYork", "visitor", 20, "Tomorrow in 8 AM", "You’re near 8 PM"],
  ["berlin", "home", 5, "I’m in 5 AM", "Yesterday in 11 PM"],
  ["berlin", "visitor", 18, "Tomorrow in 12 AM", "You’re near 6 PM"],
  ["auckland", "visitor", 2, "Yesterday in 8 PM", "You’re near 2 AM"],
  ["auckland", "home", 23, "I’m in 11 PM", "Tomorrow in 5 AM"],
  ["mumbai", "home", 21, "I’m in 9 PM", "You’re near 7:30 PM"],
  ["mumbai", "visitor", 23, "Tomorrow in 12:30 AM", "You’re near 11 PM"],
]

async function auditSameMoment(engine: Browser, visitor: Visitor) {
  const name = `${visitor} ${engine.browserType().name()}`
  const { page, errors, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor, theirs: "snow" },
    { reducedMotion: "reduce" },
  )
  const say = async (side: Side) => {
    const [lead, , detail] = (await words(page, side)).split(/\n+/)
    return `${lead} ${detail!.split(",")[0]}`
  }
  await number(page, "home", "Temperature").click()
  for (const [, side, hour, mine, theirs] of sameMoments.filter(([who]) => who === visitor)) {
    await pinHour(page, side, hour)
    const said = [await say("home"), await say("visitor")]
    check(
      `both sides show the same moment, ${side} ${hour} ${name}`,
      said.join() === [mine, theirs].join(),
      said.join(),
    )
    const shown = await labels(page)
    check(
      `and so do the lines, ${side} ${hour} ${name}`,
      [mine, theirs].every((text, index) => text.endsWith(shown[index]!.split(" at ")[1]!)),
      shown.join(),
    )
    await page.locator("button.day-marker__label").first().click()
  }

  if (visitor === "newYork") {
    // 2 degrees warmer than today, and then the other hours of that line.
    await pinHour(page, "visitor", 20)
    const tomorrow = (await labels(page))[0]
    check(`another day has its own line, ${name}`, tomorrow === "88° at 8 AM", tomorrow)
    await pinHour(page, "home", 15)
    check(
      `on which every hour can be pinned, ${name}`,
      (await labels(page)).join() === "97° at 3 PM,21° at 3 AM" &&
        (await say("home")).startsWith("Tomorrow"),
      (await labels(page)).join(),
    )
    // As far as the forecasts go, and not beyond.
    for (const side of ["home", "visitor", "home", "visitor"] as const) {
      await pinHour(page, side, 23)
    }
    check(
      `it ends where the forecast ends, ${name}`,
      (await labels(page))[0]!.endsWith("at 11 PM") && (await say("home")).startsWith("Tomorrow"),
      (await labels(page)).join(),
    )
  }
  check(`no errors with two days, ${name}`, errors.length === 0, errors.join("; "))
  await close()
}

/** A postcard is sent now, whatever the sky shows. */
async function auditPostmark(engine: Browser) {
  const name = engine.browserType().name()
  const { page, close } = await open(
    engine,
    { time: "14:20", weather: "clear", visitor: "newYork" },
    { reducedMotion: "reduce" },
  )
  await number(page, "home", "Temperature").click()
  await pinHour(page, "visitor", 20)
  await page.getByRole("button", { name: "Turn into a postcard" }).click()
  await page.getByLabel("Your message").fill("Hello")
  await page.getByRole("button", { name: "Send postcard" }).click()
  await page.locator(".postmark").waitFor()
  const mark = await page.locator(".postmark").textContent()
  check(`the postmark has today's date, ${name}`, mark!.includes("1 Jan 2027"), mark!)
  await close()
}

/** Another day's words and labels need no more room than today's. */
async function auditRoom(engine: Browser, [width, height]: readonly [number, number]) {
  const label = `${width}x${height} ${engine.browserType().name()}`
  const { page, close } = await open(
    engine,
    { time: "14:20", weather: "rain", visitor: "newYork", theirs: "rain" },
    { viewport: { width, height }, reducedMotion: "reduce" },
  )
  await page.waitForFunction(() => !document.querySelector(".weather-number:disabled"))
  const layout = () =>
    page.evaluate(() => {
      const box = (element: Element) => element.getBoundingClientRect()
      const all = (selector: string) => [...document.querySelectorAll(selector)]
      return {
        horizon: all(".sky-pane__sky")
          .map((sky) => box(sky).bottom)
          .join(),
        clear: all(".place-weather").every((place) => {
          const [words, tiles] = [".place-weather__detail", ".place-weather__numbers"].map((part) =>
            box(place.querySelector(part)!),
          )
          return words!.bottom <= tiles!.top + 0.5 || words!.right <= tiles!.left
        }),
        inside: all(".day-marker__label").every((part) => {
          const [tag, line] = [box(part), box(part.parentElement!)]
          return tag.left >= line.left && tag.right <= line.right && tag.top >= 0
        }),
        named: all(".place-weather__place").every(
          (place) => place.scrollWidth <= place.clientWidth,
        ),
      }
    })
  const { horizon } = await layout()
  await number(page, "home", "Air quality").click()
  for (const [side, hour] of [
    ["home", 11],
    ["visitor", 23],
  ] as const) {
    await pinHour(page, side, hour)
    const after = await layout()
    const problems = [
      after.horizon !== horizon && "the horizon moves",
      !after.clear && "words touch the numbers",
      !after.inside && "a label leaves its side",
      !after.named && "a name is cut off",
    ].filter(Boolean)
    check(
      `another day fits, ${side} ${hour} ${label}`,
      problems.length === 0,
      `${problems.join(", ")}: ${await words(page, "home")}`,
    )
  }
  await close()
}

/** The words on both skies can be read at any hour that can be pinned. See also `moments`. */
export function travelAudits(engine: Browser, screens: readonly [number, number][]) {
  const visitors = [...new Set(sameMoments.map(([visitor]) => visitor))]
  return [
    ...(["light", "dark"] as const).flatMap((scheme) =>
      [3, 6, 9, 18, 21].flatMap((hour) => [
        () => auditSameAsThen(engine, { weather: "clear", visitor: "nearby" }, hour, scheme),
        () =>
          auditSameAsThen(
            engine,
            { weather: "partlyCloudy", visitor: "newYork", theirs: "rain" },
            hour,
            scheme,
          ),
      ]),
    ),
    () => auditTimeLapse(engine),
    () => auditPointingChangesNoSky(engine),
    () => auditPostmark(engine),
    ...visitors.map((visitor) => () => auditSameMoment(engine, visitor)),
    ...screens.map((screen) => () => auditRoom(engine, screen)),
  ]
}
