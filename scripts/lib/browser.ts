import { chromium } from "@playwright/test"
import type { Browser, BrowserContext, BrowserContextOptions, Page, Route } from "@playwright/test"

import { profile } from "../../src/content/profile.ts"

export const siteUrl = process.env.AUDIT_URL ?? "http://127.0.0.1:4173"

/**
 * A day of weather. The temperature is the middle of the day's range, which spans 8 degrees, and the
 * UV index is the one at noon. Yesterday was 2 degrees colder, and tomorrow will be 2 warmer.
 */
export const weathers = {
  clear: {
    cloud: 5,
    rain: 0,
    code: 0,
    temperature: 30,
    chance: 0,
    wind: 6,
    from: 100,
    humid: 55,
    uv: 9,
    air: { us: 78, european: 44 },
  },
  partlyCloudy: {
    cloud: 40,
    rain: 0,
    code: 2,
    temperature: 30,
    chance: 10,
    wind: 9,
    from: 120,
    humid: 65,
    uv: 7,
    air: { us: 42, european: 18 },
  },
  rain: {
    cloud: 95,
    rain: 2,
    code: 61,
    temperature: 26,
    chance: 85,
    wind: 22,
    from: 80,
    humid: 94,
    uv: 3,
    air: { us: 120, european: 70 },
  },
  snow: {
    cloud: 90,
    rain: 1,
    code: 73,
    temperature: -4,
    chance: 70,
    wind: 28,
    from: 300,
    humid: 88,
    uv: 1,
    air: { us: 55, european: 35 },
  },
  frost: {
    cloud: 10,
    rain: 0,
    code: 0,
    temperature: -2,
    chance: 5,
    wind: 12,
    from: 290,
    humid: 60,
    uv: 2,
    air: { us: 160, european: 90 },
  },
  // As hot, sunny and polluted as it gets.
  worst: {
    cloud: 0,
    rain: 0,
    code: 0,
    temperature: 42,
    chance: 0,
    wind: 4,
    from: 90,
    humid: 20,
    uv: 16,
    air: { us: 480, european: 180 },
  },
} as const
export type Weather = keyof typeof weathers | "failure"

/** Where the made-up visitor is, as GeoJS would answer. */
export const visitors = {
  nearby: { city: "Thủ Đức", latitude: "10.85", longitude: "106.75", offset: 420 },
  hanoi: { city: "Hanoi", latitude: "21.0184", longitude: "105.8461", offset: 420 },
  newYork: { city: "New York", latitude: "40.8123", longitude: "-73.9682", offset: -300 },
  berlin: { city: "Berlin", latitude: "52.5126", longitude: "13.3315", offset: 60 },
  // Half an hour off.
  mumbai: { city: "Mumbai", latitude: "19.0728", longitude: "72.8826", offset: 330 },
  auckland: { city: "Auckland", latitude: "-36.8485", longitude: "174.7635", offset: 780 },
  tromso: { city: "Tromsø", latitude: "69.65", longitude: "18.96", offset: 60 },
  longName: {
    city: "San Fernando del Valle de Catamarca",
    latitude: "-28.4696",
    longitude: "-65.7852",
    offset: -180,
  },
  // Only the country is known.
  vague: { latitude: "37.751", longitude: "-97.822", offset: -360, accuracy: 1000 },
  // Stopped by an ad blocker, for example.
  blocked: null,
} as const
export type Visitor = keyof typeof visitors

/** Uses the graphics card when there is one, which makes the animated sky quick to capture. */
export function launch(): Promise<Browser> {
  return chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist"] })
}

const countries: Partial<Record<Visitor, string>> = { newYork: "US", berlin: "DE", hanoi: "VN" }

const localTime = (utcOffsetMinutes: number, now: number) =>
  new Date(now + utcOffsetMinutes * 60_000).toISOString().slice(0, 16)

/** Every hour from yesterday to tomorrow. */
const perHour = <Value>(valueAt: (hour: number, day: number) => Value) =>
  [-1, 0, 1].flatMap((day) => Array.from({ length: 24 }, (_, hour) => valueAt(hour, day)))

const hoursAround = (utcOffsetMinutes: number, now: number) =>
  perHour((hour, day) => {
    const date = localTime(utcOffsetMinutes, now + day * 86_400_000).slice(0, 10)
    return `${date}T${String(hour).padStart(2, "0")}:00`
  })

function weatherResponse(weather: keyof typeof weathers, utcOffsetMinutes: number, now: number) {
  const { cloud, rain, code, temperature, chance, wind, from, humid, uv } = weathers[weather]
  const always = (value: number) => perHour(() => value)
  // Coldest at 3 AM and hottest at 3 PM.
  const degreesAt = (hour: number, day = 0) =>
    temperature - 4 * Math.cos(((hour - 3) / 12) * Math.PI) + 2 * day
  // From 6 AM to 6 PM.
  const radiationAt = (hour: number) => uv * Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI))
  const time = localTime(utcOffsetMinutes, now)
  const thisHour = Number(time.slice(11, 13))
  const readings = {
    cloud_cover: cloud,
    weather_code: code,
    wind_speed_10m: wind,
    wind_direction_10m: from,
    relative_humidity_2m: humid,
  }
  return {
    utc_offset_seconds: utcOffsetMinutes * 60,
    current: {
      time,
      interval: 900,
      ...readings,
      precipitation: rain / 4,
      temperature_2m: degreesAt(thisHour),
      uv_index: radiationAt(thisHour),
    },
    hourly: {
      time: hoursAround(utcOffsetMinutes, now),
      ...Object.fromEntries(Object.entries(readings).map(([name, value]) => [name, always(value)])),
      precipitation: always(rain),
      precipitation_probability: always(chance),
      temperature_2m: perHour(degreesAt),
      uv_index: perHour(radiationAt),
    },
  }
}

/** Worst at 2 AM and 2 PM, and better in between. */
function airResponse(weather: keyof typeof weathers, utcOffsetMinutes: number, now: number) {
  const { us, european } = weathers[weather].air
  const time = localTime(utcOffsetMinutes, now)
  const indexAt = (worst: number, hour: number) =>
    Math.round(worst * (0.85 + 0.15 * Math.cos(((hour - 2) / 6) * Math.PI)))
  const thisHour = Number(time.slice(11, 13))
  return {
    utc_offset_seconds: utcOffsetMinutes * 60,
    current: { time, us_aqi: indexAt(us, thisHour), european_aqi: indexAt(european, thisHour) },
    hourly: {
      time: hoursAround(utcOffsetMinutes, now),
      us_aqi: perHour((hour) => indexAt(us, hour)),
      european_aqi: perHour((hour) => indexAt(european, hour)),
    },
  }
}

export interface Moment {
  /** Local time in Ho Chi Minh City, such as "17:40". */
  time: string
  weather: Weather
  /** Someone nearby unless given, so that there is one sky. */
  visitor?: Visitor
  /** The weather there. The same as in the city unless given. */
  theirs?: Weather
  /** Whether the air quality fails to come, or what it waits for. */
  air?: "failure" | Promise<void>
}

export interface Site {
  page: Page
  errors: string[]
  /** Addresses that were asked for anything besides the site itself. */
  requests: string[]
  close: () => Promise<void>
}

/** What Formspree makes of a postcard. */
export type Delivery = "sent" | "wrong address" | "refused" | "offline"

const deliveries = {
  sent: { status: 200, json: { ok: true } },
  "wrong address": {
    status: 422,
    json: { errors: [{ code: "TYPE_EMAIL", field: "email", message: "should be an email" }] },
  },
  refused: { status: 403, json: { error: "Not from here" } },
} as const

/** Answers for Formspree from now on, and returns the postcards it gets. It can be made to wait. */
export async function fakeFormspree(
  context: BrowserContext,
  delivery: Delivery,
  until?: Promise<void>,
) {
  const postcards: Record<string, string>[] = []
  await context.route("https://formspree.io/**", async (route) => {
    postcards.push(Object.fromEntries(new URLSearchParams(route.request().postData() ?? "")))
    await until
    if (delivery === "offline") return route.abort()
    return route.fulfill({
      ...deliveries[delivery],
      headers: { "Access-Control-Allow-Origin": "*" },
    })
  })
  return postcards
}

/** Answers for the location and weather services, which are never really asked. */
export async function fakeServices(
  context: BrowserContext,
  { weather, visitor = "nearby", theirs = weather, air }: Omit<Moment, "time">,
  now: () => number,
  requests: string[] = [],
): Promise<void> {
  const whereabouts = visitors[visitor]
  await context.route("https://get.geojs.io/**", (route) => {
    requests.push(route.request().url())
    if (!whereabouts) return route.abort()
    const { offset: _, ...answer } = whereabouts
    return route.fulfill({ json: { accuracy: 20, country_code: countries[visitor], ...answer } })
  })
  const answer = async (
    route: Route,
    respond: (weather: keyof typeof weathers, utcOffsetMinutes: number, now: number) => object,
  ) => {
    const url = new URL(route.request().url())
    requests.push(url.href)
    const atHome = url.searchParams.get("latitude") === String(profile.location.latitude)
    const name = atHome ? weather : theirs
    if (name === "failure") return route.abort()
    const offset = atHome ? profile.location.utcOffsetMinutes : whereabouts!.offset
    return route.fulfill({ json: respond(name, offset, now()) })
  }
  await context.route("https://api.open-meteo.com/**", (route) => answer(route, weatherResponse))
  await context.route("https://air-quality-api.open-meteo.com/**", async (route) => {
    if (air === "failure") return route.abort()
    await air
    return answer(route, airResponse)
  })
}

/** Opens the site at a chosen moment, without touching the real services. */
export async function openSite(
  browser: Browser,
  { time, ...world }: Moment,
  options: BrowserContextOptions = {},
  hash = "",
): Promise<Site> {
  // The site must not go by the browser's own clock, so that is set to somewhere else entirely.
  const context = await browser.newContext({ timezoneId: "Pacific/Honolulu", ...options })
  context.setDefaultTimeout(8000)
  const page = await context.newPage()
  const errors: string[] = []
  const requests: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    // The browser logs the deliberately failed requests by itself.
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) {
      errors.push(message.text())
    }
  })
  const start = new Date(`2027-01-01T${time}:00+07:00`)
  await page.clock.install({ time: start })
  await fakeServices(context, world, () => start.getTime(), requests)
  if (world.air instanceof Promise) {
    // The site would give up after a while, which a busy computer can take for everything else.
    await context.addInitScript(() => {
      AbortSignal.timeout = () => new AbortController().signal
    })
  }
  // No check may ever send a real postcard.
  await fakeFormspree(context, "sent")
  await page.goto(siteUrl + hash, { waitUntil: "load" })
  return { page, errors, requests, close: () => context.close() }
}

/**
 * Opens the page again as if a toolbar covered the lowest part of the screen, as in Safari on iPhones,
 * which still draws the page behind it. What goes by the smallest screen ends above it.
 */
export async function coverWithToolbar(page: Page, height: number): Promise<void> {
  await page.route(/(\/|\.css)$/, async (route) => {
    const response = await route.fetch()
    const text = await response.text()
    const body = text.replace(
      /([\d.]+)svh/g,
      (_, share) => `calc(${share}lvh - ${(share / 100) * height}px)`,
    )
    return route.fulfill({ response, body })
  })
  await page.reload({ waitUntil: "load" })
}

/** Runs independent jobs a few at a time. One that throws is reported, and the rest carry on. */
export async function runAll(
  jobs: readonly (() => Promise<void>)[],
  onError: (error: unknown) => void,
  workers = 4,
): Promise<void> {
  const queue = [...jobs]
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await job().catch(onError)
    }),
  )
}
