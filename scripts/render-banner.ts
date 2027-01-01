/**
 * Draws the sky over the city as it is right now, in light and dark, for the README of the GitHub
 * profile. Run by .github/workflows/banner.yml every hour. Needs no browser.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"

import { packPng } from "./lib/png.ts"
import type { Picture } from "./lib/png.ts"

/** See src/entry-banner.ts. What is known about the weather only passes through here. */
interface Bundle {
  renewForecast: (kept: unknown, now: number) => Promise<{ askedAt: number } | null>
  conditionsAt: (kept: unknown, moment: number) => { description: string } | null
  drawBanner: (
    moment: { instant: number; conditions: unknown; appearance: "light" | "dark" },
    toUrl: (picture: Picture) => string,
  ) => string
}

const folder = "artifacts/banner"
const keptForecast = `${folder}/forecast.json`

const { renewForecast, conditionsAt, drawBanner } = (await import(
  pathToFileURL("dist-ssr/entry-banner.js").href
)) as Bundle

/** The forecast of an earlier run, if there is one. */
async function readKept(): Promise<unknown> {
  try {
    return JSON.parse(await readFile(keptForecast, "utf8"))
  } catch {
    return null
  }
}

const now = Date.now()
const kept = await renewForecast(await readKept(), now)
const conditions = conditionsAt(kept, now)
if (!kept || !conditions) console.warn("The weather is unknown, so the sky is clear")
else if (kept.askedAt !== now) {
  console.warn(`No new forecast, so this is the one from ${new Date(kept.askedAt).toISOString()}`)
}

const toUrl = (picture: Picture) => `data:image/png;base64,${packPng(picture).toString("base64")}`

await mkdir(folder, { recursive: true })
if (kept) await writeFile(keptForecast, JSON.stringify(kept))
for (const appearance of ["light", "dark"] as const) {
  const svg = drawBanner({ instant: now, conditions, appearance }, toUrl)
  await writeFile(`${folder}/${appearance}.svg`, svg)
  console.log(`Wrote ${folder}/${appearance}.svg (${svg.length} bytes)`)
}
