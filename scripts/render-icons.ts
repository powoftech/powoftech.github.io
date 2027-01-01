/**
 * Draws the icon files at noon: the stamp as the browser's tab shows it for the smallest sizes, and
 * photographs of the real one on the postcard for the larger. Needs `vp preview` running.
 */
import { writeFile } from "node:fs/promises"

import { launch, openSite } from "./lib/browser.ts"
import { packIco } from "./lib/ico.ts"

const browser = await launch()
const { page, close } = await openSite(
  browser,
  // Without weather, the sky is perfectly clear.
  { time: "12:00", weather: "failure" },
  { viewport: { width: 200, height: 200 }, colorScheme: "light", reducedMotion: "reduce" },
)
const address = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href")
const svg = decodeURIComponent(address!.replace("data:image/svg+xml,", ""))
const stamp = await page.locator(".sky-stamp").evaluate((element) => element.outerHTML)

/** Photographs something on a square of its own, with the site's styles and colors. */
async function photograph(size: number, content: string, background = "none") {
  await page.evaluate(
    ([size, content, background]) => {
      document.body.innerHTML = `<div id="icon" style="background: ${background}; display: grid;
        height: ${size}px; inset: 0 auto auto 0; place-items: center; position: fixed;
        width: ${size}px">${content}</div>`
      document.documentElement.style.background = document.body.style.background = "none"
    },
    [size, content, background] as const,
  )
  // Too much like a weather icon at this size.
  await page.addStyleTag({ content: ".sky-stamp__sun { display: none }" })
  const clip = { x: 0, y: 0, width: size, height: size }
  return page.screenshot({ clip, omitBackground: true })
}
const drawn = (size: number) =>
  photograph(size, svg.replace("<svg ", `<svg height="${size}" width="${size}" `))
const real = (size: number, height: number, background?: string) =>
  photograph(size, `<div style="font-size: ${height / 6}px">${stamp}</div>`, background)

const files = {
  "favicon.svg": `${svg}\n`,
  // Search engines ask for at least 48 pixels.
  "favicon.ico": packIco([
    { size: 16, png: await drawn(16) },
    { size: 32, png: await drawn(32) },
    { size: 48, png: await real(48, 48) },
  ]),
  // Phones round the corners by themselves. The background is the paper of the postcard.
  "apple-touch-icon.png": await real(180, 132, "var(--fill)"),
}
await close()
await browser.close()
for (const [name, content] of Object.entries(files)) {
  await writeFile(`public/${name}`, content)
  console.log(`Wrote public/${name} (${content.length} bytes)`)
}
