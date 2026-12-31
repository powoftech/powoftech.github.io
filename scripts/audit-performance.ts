import { mkdir, writeFile } from "node:fs/promises"

const baseURL = process.env.AUDIT_URL ?? "http://127.0.0.1:4173"
const reportDirectory = "artifacts/lighthouse"
const debugPort = 9222

await mkdir(reportDirectory, { recursive: true })
{
  const { chromium } = await import("@playwright/test")
  const browser = await chromium.launch({
    headless: true,
    args: [`--remote-debugging-port=${debugPort}`],
  })
  const { default: lighthouse } = await import("lighthouse")
  for (const theme of ["light", "dark"]) {
    const result = await lighthouse(baseURL, {
      port: debugPort,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
    })
    if (!result) throw new Error("Lighthouse returned no result")
    await writeFile(`${reportDirectory}/${theme}.json`, JSON.stringify(result.lhr))
    const scores = Object.fromEntries(
      Object.entries(result.lhr.categories).map(([key, category]) => [
        key,
        Math.round((category.score ?? 0) * 100),
      ]),
    )
    console.log(`${theme}: ${JSON.stringify(scores)}`)
    for (const audit of Object.values(result.lhr.audits)) {
      if (audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== "notApplicable") {
        console.log(`  ${audit.id}: ${audit.title} (${audit.displayValue ?? audit.score})`)
      }
    }
  }
  await browser.close()
}
