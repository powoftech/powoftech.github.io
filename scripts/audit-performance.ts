import { mkdir, writeFile } from "node:fs/promises"

import { chromium } from "@playwright/test"
import lighthouse, { desktopConfig } from "lighthouse"

import { siteUrl } from "./lib/browser.ts"

const directory = "artifacts/lighthouse"
const port = 9222
const minimums = { performance: 95, accessibility: 100, "best-practices": 100, seo: 100 }

await mkdir(directory, { recursive: true })
// By default the browser has no graphics card, like PageSpeed Insights, and the site shows its
// plain CSS sky. Pass "gpu" to measure the animated sky instead.
const gpu = process.argv[2] === "gpu"
const browser = await chromium.launch({
  args: [
    `--remote-debugging-port=${port}`,
    ...(gpu ? ["--enable-gpu", "--ignore-gpu-blocklist"] : []),
  ],
})

if (gpu) {
  // A browser someone is already using has its graphics running. Starting them cold takes about
  // 0.4 seconds, which would otherwise be blamed on the site.
  const page = await browser.newPage()
  await page.evaluate(() => {
    document.createElement("canvas").getContext("webgl2")
  })
  await page.close()
}

// One at a time: runs that share the processor would slow each other down and skew the scores.
for (const [device, config] of [
  ["mobile", undefined],
  ["desktop", desktopConfig],
] as const) {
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
  await writeFile(`${directory}/${device}.json`, JSON.stringify(result.lhr))

  const scores = Object.entries(minimums).map(([id, minimum]) => {
    const score = Math.round((categories[id]?.score ?? 0) * 100)
    if (score < minimum) process.exitCode = 1
    return `${id} ${score}${score < minimum ? ` (below ${minimum})` : ""}`
  })
  console.log(`${device}: ${scores.join(", ")}`)

  const shift = audits["cumulative-layout-shift"]?.numericValue ?? 1
  if (shift >= 0.0005) process.exitCode = 1
  for (const id of [
    "first-contentful-paint",
    "largest-contentful-paint",
    "total-blocking-time",
    "cumulative-layout-shift",
    "total-byte-weight",
  ]) {
    console.log(`  ${id}: ${audits[id]?.displayValue}`)
  }
  for (const audit of Object.values(audits)) {
    if (audit.score === 0) console.log(`  failed: ${audit.id} ${audit.displayValue ?? ""}`)
  }
}

await browser.close()
