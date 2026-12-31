/** Photographs the real site at sunset for link previews. Needs `vp preview` running. */
import { launch, openSite } from "./lib/browser.ts"

const browser = await launch()
const { page, close } = await openSite(
  browser,
  { time: "17:33", weather: "partlyCloudy" },
  { viewport: { width: 1200, height: 630 }, colorScheme: "light", reducedMotion: "reduce" },
)
await page.addStyleTag({
  content: `
    .sheet, .place-weather__detail, .place-weather__numbers { display: none }
    .sky-hero { --words: 0; min-height: 630px }
    .sky-pane__words { padding-bottom: 40px }
    .place-weather__place { font-size: 28px; font-weight: 500 }
  `,
})
await page.getByText("partly cloudy").waitFor({ state: "attached" })
// The clouds only start once the animated sky has loaded.
await page.locator(".sky-canvas[data-ready]").waitFor()
await page.locator(".place-weather__place").evaluate((element) => {
  element.textContent = "@powoftech in Ho Chi Minh City"
})
// Let the clouds and colors settle.
await page.clock.runFor(4000)
await page.waitForTimeout(500)
await page.screenshot({ path: "public/og-image.png" })
await close()
await browser.close()
console.log("Wrote public/og-image.png")
