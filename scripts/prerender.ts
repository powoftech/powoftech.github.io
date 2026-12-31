/** Writes the app's markup into dist/index.html, so the page is complete before any script runs. */
import { readFile, writeFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"

const page = "dist/index.html"
const placeholder = "<!--app-->"

const { render } = (await import(pathToFileURL("dist-ssr/entry-server.js").href)) as {
  render: () => string
}
const template = await readFile(page, "utf8")
if (!template.includes(placeholder)) throw new Error(`${page} has no ${placeholder} placeholder`)

const markup = render()
await writeFile(
  page,
  template.replace(placeholder, () => markup),
)
console.log(`Prerendered ${page} (${markup.length} characters)`)
