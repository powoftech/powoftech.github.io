/**
 * Cuts Inter down to the letters of the name, in the one weight it is set in. The name spans the
 * screen, so it has to be exactly as wide on every device, whatever font the rest is shown in.
 * The banner gets the name as an outline, because pictures can't count on fonts.
 * Run again after changing the name.
 */
import { readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import { Blob, Buffer as Text, Face, Font, shape } from "harfbuzzjs"
import subsetFont from "subset-font"

import { profile } from "../src/content/profile.ts"

const source = fileURLToPath(
  import.meta.resolve("@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2"),
)
const target = "src/assets/name.woff2"

const inter = await readFile(source)
const variationAxes = { opsz: 32, wght: 700 }
const font = await subsetFont(inter, profile.name, { targetFormat: "woff2", variationAxes })
await writeFile(target, font)
console.log(`Wrote ${target} (${font.length} bytes)`)

/** As in SunlitName.css. */
const LETTER_SPACING = -0.055
const outlineTarget = "src/features/banner/nameOutline.ts"

const face = new Face(
  new Blob(await subsetFont(inter, profile.name, { targetFormat: "sfnt", variationAxes })),
)
const shaped = new Font(face)
const text = new Text()
text.addText(profile.name)
text.guessSegmentProperties()
shape(shaped, text)

const em = face.upem
let pen = 0
let left = Infinity
let right = -Infinity
const outline = text
  .getGlyphInfosAndPositions()
  .map(({ codepoint, xAdvance = 0 }) => {
    // Every command is a letter and pairs of coordinates, in which y points up.
    const path = shaped.glyphToPath(codepoint).replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => {
      const across = pen + Number(x)
      left = Math.min(left, across)
      right = Math.max(right, across)
      return `${Math.round(across)} ${Math.round(-Number(y))}`
    })
    pen += xAdvance + LETTER_SPACING * em
    return path
  })
  .join("")
await writeFile(
  outlineTarget,
  `/** The letters of the name, standing on y = 0. Made by scripts/subset-name-font.ts. */
export const nameOutline = {
  em: ${em},
  left: ${Math.round(left)},
  right: ${Math.round(right)},
  path: "${outline}",
}
`,
)
console.log(`Wrote ${outlineTarget}`)
