/**
 * Cuts Inter down to the letters of the name, in the one weight it is set in. The name spans the
 * screen, so it has to be exactly as wide on every device, whatever font the rest is shown in.
 * Run again after changing the name.
 */
import { readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import subsetFont from "subset-font"

import { profile } from "../src/content/profile.ts"

const source = fileURLToPath(
  import.meta.resolve("@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2"),
)
const target = "src/assets/name.woff2"

const font = await subsetFont(await readFile(source), profile.name, {
  targetFormat: "woff2",
  variationAxes: { opsz: 32, wght: 700 },
})
await writeFile(target, font)
console.log(`Wrote ${target} (${font.length} bytes)`)
