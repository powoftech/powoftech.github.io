/** Photographs the real site at sunset for link previews. Needs `vp preview` running. */
import { launch, openSite } from "./lib/browser.ts"

const browser = await launch()
const { page, close } = await openSite(
  browser,
  { time: "17:30", weather: "partlyCloudy" },
  { viewport: { width: 1200, height: 630 }, colorScheme: "light" },
)
await page.addStyleTag({
  content: `
    .top-bar, .sheet, .sky-hero__action, .day-scrubber__arc { display: none }
    .sky-hero { min-height: 630px }
    .sky-hero__text { padding-bottom: 56px }
    .sky-hero__name { font-size: 102px }
    .sky-hero__sentence { font-size: 26px; margin-top: 14px }
  `,
})
await page.getByText("partly cloudy").waitFor()
// The clouds only start once the animated sky has loaded.
await page.locator(".sky-canvas[data-ready]").waitFor()
await page.locator(".sky-hero__sentence").evaluate((element) => {
  element.textContent = "@powoftech in Ho Chi Minh City"
})
// Let the clouds and colors settle.
await page.clock.runFor(4000)
await page.waitForTimeout(500)
await page.screenshot({ path: "public/og-image.png" })
await close()
await browser.close()
console.log("Wrote public/og-image.png")
