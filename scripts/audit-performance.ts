import { mkdir, writeFile } from "node:fs/promises"

import { chromium } from "@playwright/test"
import lighthouse, { desktopConfig } from "lighthouse"

import { siteUrl } from "./lib/browser.ts"

const directory = "artifacts/lighthouse"
const port = 9222
const minimums = { performance: 95, accessibility: 100, "best-practices": 100, seo: 100 }

/**
 * The page opens differently for a visitor in another time zone, so both kinds are measured. Half a
 * day away, the sky has the most to change.
 */
const zones = { home: "Asia/Ho_Chi_Minh", abroad: "America/New_York" }

// By default the browser has no graphics card, like PageSpeed Insights, and the site shows its
// plain CSS sky. Pass "gpu" to measure the animated sky instead.
const gpu = process.argv[2] === "gpu"

/** Lighthouse opens its own page in this browser, and every page here gets the time zone. */
async function openBrowser(timezoneId: string) {
  const browser = await chromium.launchPersistentContext("", {
    args: [
      `--remote-debugging-port=${port}`,
      ...(gpu ? ["--enable-gpu", "--ignore-gpu-blocklist"] : []),
    ],
    timezoneId,
    viewport: null,
  })
  if (gpu) {
    // A browser someone is already using has its graphics running. Starting them cold takes about
    // 0.4 seconds, which would otherwise be blamed on the site.
    await browser.pages()[0]!.evaluate(() => {
      document.createElement("canvas").getContext("webgl2")
    })
  }
  return browser
}

async function audit(name: string, config: typeof desktopConfig | undefined) {
  const result = await lighthouse(
    siteUrl,
    {
      port,
      output: "json",
      logLevel: "error",
      maxWaitForLoad: 20_000,
      onlyCategories: Object.keys(minimums),
    },
    config,
  )
  if (!result) throw new Error("Lighthouse returned no result")
  const { categories, audits } = result.lhr
  await writeFile(`${directory}/${name}.json`, JSON.stringify(result.lhr))

  const scores = Object.entries(minimums).map(([id, minimum]) => {
    const score = Math.round((categories[id]?.score ?? 0) * 100)
    if (score < minimum) process.exitCode = 1
    return `${id} ${score}${score < minimum ? ` (below ${minimum})` : ""}`
  })
  console.log(`${name}: ${scores.join(", ")}`)

  const shift = audits["cumulative-layout-shift"]?.numericValue ?? 1
  if (shift >= 0.0005) process.exitCode = 1
  for (const id of [
    "first-contentful-paint",
    "largest-contentful-paint",
    "speed-index",
    "total-blocking-time",
    "cumulative-layout-shift",
    "total-byte-weight",
  ]) {
    console.log(`  ${id}: ${audits[id]?.displayValue}`)
  }
  for (const { id, score, displayValue } of Object.values(audits)) {
    if (score === 0) console.log(`  failed: ${id} ${displayValue ?? ""}`)
  }
}

await mkdir(directory, { recursive: true })
// One at a time: runs that share the processor would slow each other down and skew the scores.
for (const [visitor, zone] of Object.entries(zones)) {
  const browser = await openBrowser(zone)
  await audit(`mobile-${visitor}`, undefined)
  await audit(`desktop-${visitor}`, desktopConfig)
  await browser.close()
}
