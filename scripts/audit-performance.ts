import { mkdir, writeFile } from "node:fs/promises"

import { chromium } from "@playwright/test"
import lighthouse, { desktopConfig } from "lighthouse"

import { fakeServices, siteUrl } from "./lib/browser.ts"
import type { Visitor } from "./lib/browser.ts"

const directory = "artifacts/lighthouse"
const port = 9222
const minimums = { performance: 95, accessibility: 100, "best-practices": 100, seo: 100 }

/** With two skies there is more to draw, and the second one slides in, so both are measured. */
const visitors: Record<string, Visitor> = { "one-sky": "nearby", "two-skies": "newYork" }

// By default the browser has no graphics card, like PageSpeed Insights, and the site shows its
// plain CSS sky. Pass "gpu" to measure the animated sky instead.
const gpu = process.argv[2] === "gpu"

/** Lighthouse opens its own page in this browser, and every page here gets the made-up weather. */
async function openBrowser(visitor: Visitor, requests: string[]) {
  const browser = await chromium.launchPersistentContext("", {
    args: [
      `--remote-debugging-port=${port}`,
      ...(gpu ? ["--enable-gpu", "--ignore-gpu-blocklist"] : []),
    ],
    viewport: null,
  })
  await fakeServices(
    browser,
    { weather: "partlyCloudy", visitor, theirs: "snow" },
    Date.now,
    requests,
  )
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
for (const [name, visitor] of Object.entries(visitors)) {
  const requests: string[] = []
  const browser = await openBrowser(visitor, requests)
  await audit(`mobile-${name}`, undefined)
  await audit(`desktop-${name}`, desktopConfig)
  await browser.close()
  // Otherwise the scores would be about the real services, or about a page still waiting for them.
  if (requests.length === 0) throw new Error("The made-up services were never asked")
}
