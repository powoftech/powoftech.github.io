import type { Page } from "@playwright/test"

/** Shows nothing but one piece of text, black on white. */
const only = (selector: string) => `
  .sky-hero, .sky-hero__sky { background: #ffffff !important }
  .sky-hero *, .sheet { visibility: hidden !important }
  .sky-hero ${selector} { color: #000000 !important; transition: none !important; visibility: visible !important }
`
const without = (selector: string) => `.sky-hero ${selector} { visibility: hidden !important }`

type Band = { x: number; y: number; width: number; height: number }

/** Photographs part of the screen under a temporary stylesheet. The picture has to be still. */
async function photograph(page: Page, clip: Band, styles?: string): Promise<string> {
  const sheet = styles ? await page.addStyleTag({ content: styles }) : null
  const picture = await page.screenshot({ animations: "disabled", clip })
  await sheet?.evaluate((element) => (element as HTMLStyleElement).remove())
  return picture.toString("base64")
}

export interface TextReport {
  /** Edges of the letters themselves, in pixels, without the empty space fonts add around them. */
  left: number
  right: number
  top: number
  bottom: number
  /** Contrast that all but the least readable hundredth of the letters reach against the sky. */
  contrast: number
}

/** Looks at the text as it was actually drawn, with sun, glare and clouds around it. */
export async function inspectText(page: Page, text: "name" | "sentence"): Promise<TextReport> {
  // The name has a second copy of its letters, for where they cross the sun.
  const [original, copies] = {
    name: ["h1", ".sunlit-name"],
    sentence: [".sky-hero__sentence", ".sky-hero__sentence"],
  }[text] as [string, string]
  // The whole width, from a little above the text to a little below it.
  const box = (await page.locator(original).boundingBox())!
  const y = Math.max(0, Math.floor(box.y) - 20)
  const { width } = page.viewportSize()!
  const band = { x: 0, y, width, height: Math.ceil(box.height) + 40 }
  const shots = [
    await photograph(page, band, only(original)),
    await photograph(page, band, without(copies)),
    await photograph(page, band),
  ]
  const { contrast, ...edges } = await page.evaluate(async (pictures) => {
    const [letters, sky, scene] = (await Promise.all(
      pictures.map(async (picture) => {
        const image = new Image()
        image.src = `data:image/png;base64,${picture}`
        await image.decode()
        const canvas = new OffscreenCanvas(image.width, image.height)
        const context = canvas.getContext("2d")!
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, image.width, image.height)
      }),
    )) as [ImageData, ImageData, ImageData]

    const linear = (value: number) => {
      const channel = value / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    }
    const luminance = ({ data }: ImageData, index: number) =>
      0.2126 * linear(data[index]!) +
      0.7152 * linear(data[index + 1]!) +
      0.0722 * linear(data[index + 2]!)

    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
    const contrasts: number[] = []
    for (let index = 0; index < letters.data.length; index += 4) {
      const shade = letters.data[index]!
      if (shade > 128) continue
      const x = (index / 4) % letters.width
      const y = Math.floor(index / 4 / letters.width)
      box.left = Math.min(box.left, x)
      box.right = Math.max(box.right, x + 1)
      box.top = Math.min(box.top, y)
      box.bottom = Math.max(box.bottom, y + 1)
      // Pixels on the outline are part letter and part sky.
      const row = letters.width * 4
      const inside = [0, -4, 4, -row, row].every((step) => letters.data[index + step] === 0)
      if (!inside) continue
      const [first, second] = [luminance(scene, index), luminance(sky, index)]
      contrasts.push((Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05))
    }
    contrasts.sort((a, b) => a - b)
    return { ...box, contrast: contrasts[Math.floor(contrasts.length / 100)] ?? 0 }
  }, shots)
  const sharpness = await page.evaluate(() => devicePixelRatio)
  return {
    contrast,
    left: edges.left / sharpness,
    right: edges.right / sharpness,
    top: edges.top / sharpness + y,
    bottom: edges.bottom / sharpness + y,
  }
}
