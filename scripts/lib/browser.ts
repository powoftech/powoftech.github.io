import { chromium } from "@playwright/test"
import type { Browser, BrowserContextOptions, Page } from "@playwright/test"

export const siteUrl = process.env.AUDIT_URL ?? "http://127.0.0.1:4173"

/** Hourly cloud cover (%), rain (mm) and WMO code, or null for a failed request. */
export const weathers = {
  clear: [5, 0, 0],
  partlyCloudy: [40, 0, 2],
  rain: [95, 2, 61],
  failure: null,
} as const
export type Weather = keyof typeof weathers

/** Uses the graphics card when there is one, which makes the animated sky quick to capture. */
export function launch(): Promise<Browser> {
  return chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist"] })
}

function weatherResponse([cloud, rain, code]: readonly [number, number, number]) {
  return {
    current: { interval: 900, cloud_cover: cloud, precipitation: rain / 4, weather_code: code },
    hourly: {
      cloud_cover: Array(24).fill(cloud),
      precipitation: Array(24).fill(rain),
      weather_code: Array(24).fill(code),
    },
  }
}

export interface Moment {
  /** Local time in Ho Chi Minh City, such as "17:40". */
  time: string
  weather: Weather
}

/**
 * Opens the site at a chosen moment, without touching the real weather service. The visitor is on
 * the city's own time unless `timezoneId` says otherwise.
 */
export async function openSite(
  browser: Browser,
  { time, weather }: Moment,
  options: BrowserContextOptions = {},
  hash = "",
): Promise<{ page: Page; errors: string[]; close: () => Promise<void> }> {
  const context = await browser.newContext({ timezoneId: "Asia/Ho_Chi_Minh", ...options })
  context.setDefaultTimeout(8000)
  const page = await context.newPage()
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    // The browser logs the deliberately failed weather request by itself.
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) {
      errors.push(message.text())
    }
  })
  await page.clock.install({ time: new Date(`2027-01-01T${time}:00+07:00`) })
  await page.route("https://api.open-meteo.com/**", (route) => {
    const values = weathers[weather]
    return values ? route.fulfill({ json: weatherResponse(values) }) : route.abort()
  })
  await page.goto(siteUrl + hash, { waitUntil: "load" })
  return { page, errors, close: () => context.close() }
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
