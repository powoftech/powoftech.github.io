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
    .sheet, .sky-hero__hint, .sky-hero__return { display: none }
    .sky-hero { min-height: 630px }
    .sky-hero__row { min-height: 0; padding-bottom: 40px }
    .sky-hero__sentence { font-size: 28px; min-height: 0 }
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
