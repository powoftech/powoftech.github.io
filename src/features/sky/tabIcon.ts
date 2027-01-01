import { hexToOklab, mixOklab, oklabToHex } from "../../lib/color"
import type { SkyFrame } from "./frame"

/*
 * Two units are one pixel in a tab, so nearly every edge has an even number. The stamp on the
 * postcard has finer teeth and towers, which would blur into nothing at this size.
 */
const paper = "M4 0h26v32H4z"
const picture = "M8 4h18v20H8z"
const river = "M8 24h18v4H8z"
/** Bitexco tower with its landing deck, Landmark 81 with its spire, and the blocks around them. */
const city =
  "M8 24V20H10V15C10 11 11 9 13 8L14 12V14H16V16H14V20H16V18H18V12H19V9H20V4H22V9H23V12H24V18H26V24z"

/** One pixel at each of these places. */
const pixels = (places: string) => places.replace(/(\d+ \d+) ?/g, "M$1h2v2h-2z")

const holes = pixels(
  "4 0 10 0 16 0 22 0 28 0 4 6 28 6 4 12 28 12 4 18 28 18 4 24 28 24 4 30 10 30 16 30 22 30 28 30",
)
const windows = pixels("20 12 10 16 22 16 18 18 12 20 24 20 20 22")

const mix = (from: string, to: string, amount: number) =>
  oklabToHex(mixOklab(hexToOklab(from), hexToOklab(to), amount))

/**
 * The stamp from the postcard as an SVG for the browser's tab, under the sky as it is right now.
 * Mixes its colors as Skyline.css does. The holes have a little shade, or the teeth would be lost on
 * a white tab.
 */
export function tabIcon({ colors, darkness }: Pick<SkyFrame, "colors" | "darkness">): string {
  const { zenith, middle, horizon } = colors
  const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' +
    '<linearGradient id="sky" x2="0" y2="1">' +
    `<stop stop-color="${zenith}"/>` +
    `<stop offset=".55" stop-color="${middle}"/>` +
    `<stop offset="1" stop-color="${horizon}"/>` +
    "</linearGradient>" +
    `<path d="${paper}${holes}" fill="#ffffff" fill-rule="evenodd"/>` +
    `<path d="${holes}" fill-opacity=".25"/>` +
    path(picture, "url(#sky)") +
    path(river, mix(horizon, zenith, 0.3)) +
    path(city, mix(zenith, "#000000", 0.45)) +
    (darkness ? `<g opacity="${darkness.toFixed(2)}">${path(windows, "#ffdf9e")}</g>` : "") +
    "</svg>"
  )
}

/** Shows it in the tab. Browsers load an icon again whenever its address is set, even to the same. */
export function showTabIcon(frame: SkyFrame): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')!
  const address = `data:image/svg+xml,${encodeURIComponent(tabIcon(frame))}`
  if (link.href !== address) link.href = address
}
