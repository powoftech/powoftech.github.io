import type { Page } from "@playwright/test"

/** Shows nothing but some of the text, black on white. */
const only = (selector: string) => `
  .sky-hero { background: #ffffff !important }
  .sky-hero *, .sheet { visibility: hidden !important }
  ${selector}, ${selector} * {
    background: none !important; box-shadow: none !important; color: #000000 !important;
    transition: none !important; visibility: visible !important
  }
  .letters[data-outline] { -webkit-text-fill-color: #ffffff !important }
  .sky-pane:not([data-acting="temperature"]) .letters[data-outline] { visibility: hidden !important }
`
/** Hides the text itself, and leaves the buttons it is on. */
const without = (selector: string) => `
  ${selector}, ${selector} * {
    color: transparent !important; transition: none !important;
    -webkit-text-fill-color: transparent !important; -webkit-text-stroke-color: transparent !important
  }
`

type Band = { x: number; y: number; width: number; height: number }

/** Waits until the browser has drawn the last change, which can take a while when it is busy. */
export const redraw = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )

/**
 * Photographs part of a screen that holds still, until two pictures in a row are the same. A busy
 * browser can leave out a whole layer at first.
 */
export async function photographStill(page: Page, clip: Band): Promise<Buffer> {
  let picture = await page.screenshot({ animations: "disabled", clip })
  for (let tries = 0; tries < 10; tries++) {
    const previous = picture
    await redraw(page)
    picture = await page.screenshot({ animations: "disabled", clip })
    if (picture.equals(previous)) break
  }
  return picture
}

/** The same, under a temporary stylesheet. */
async function photograph(page: Page, clip: Band, styles?: string): Promise<string> {
  const sheet = styles ? await page.addStyleTag({ content: styles }) : null
  await redraw(page)
  const picture = await photographStill(page, clip)
  await sheet?.evaluate((element) => (element as HTMLStyleElement).remove())
  return picture.toString("base64")
}

export interface TextReport {
  /** Edges of the letters themselves, in pixels, without the empty space fonts add around them. */
  left: number
  right: number
  top: number
  bottom: number
  /**
   * Contrast that all but the least readable hundredth of the letters reach against the sky, for
   * the text on either side of the edge. With one sky, there is nothing on the left.
   */
  contrasts: { left: number | null; right: number | null }
}

/** Looks at the text as it was actually drawn, with sun, glare and clouds around it. */
export async function inspectText(page: Page, text: "name" | "words"): Promise<TextReport> {
  const selector = { name: ".letters", words: ".place-weather" }[text]
  const boxes = (await page.locator(selector).all()).map((each) => each.boundingBox())
  const found = (await Promise.all(boxes)).filter((box) => box !== null)
  // The whole width, from a little above the text to a little below it.
  const y = Math.max(0, Math.floor(Math.min(...found.map((box) => box.y))) - 20)
  const bottom = Math.ceil(Math.max(...found.map((box) => box.y + box.height))) + 20
  const { width } = page.viewportSize()!
  const band = { x: 0, y, width, height: bottom - y }
  const seam = await page
    .locator(".sky-hero")
    .evaluate((hero) => Number(getComputedStyle(hero).getPropertyValue("--seam")))
  const shots = [
    await photograph(page, band, only(selector)),
    await photograph(page, band, without(selector)),
    await photograph(page, band),
  ]
  const report = [shots, seam] as const
  const { contrasts, ...edges } = await page.evaluate(async ([pictures, seam]) => {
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
    const found = { left: [] as number[], right: [] as number[] }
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
      found[x < seam * letters.width ? "left" : "right"].push(
        (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05),
      )
    }
    const lowest = (contrasts: number[]) =>
      contrasts.sort((a, b) => a - b)[Math.floor(contrasts.length / 100)] ?? null
    return { ...box, contrasts: { left: lowest(found.left), right: lowest(found.right) } }
  }, report)
  const sharpness = await page.evaluate(() => devicePixelRatio)
  return {
    contrasts,
    left: edges.left / sharpness,
    right: edges.right / sharpness,
    top: edges.top / sharpness + y,
    bottom: edges.bottom / sharpness + y,
  }
}

/** True if everything in that part of the screen has the same color. */
export async function isBlank(page: Page, clip: Band): Promise<boolean> {
  const picture = await photograph(page, clip)
  return page.evaluate(async (picture) => {
    const image = new Image()
    image.src = `data:image/png;base64,${picture}`
    await image.decode()
    // Not an OffscreenCanvas, which WebKit doesn't have everywhere.
    const canvas = document.createElement("canvas")
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    return data.every((shade, index) => Math.abs(shade - data[index % 4]!) <= 1)
  }, picture)
}

/** How red every pixel in that part of the screen is, row by row, under a temporary stylesheet. */
export async function readReds(page: Page, clip: Band, styles: string): Promise<number[]> {
  const picture = await photograph(page, clip, styles)
  return page.evaluate(async (picture) => {
    const image = new Image()
    image.src = `data:image/png;base64,${picture}`
    await image.decode()
    const canvas = document.createElement("canvas")
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    return Array.from({ length: data.length / 4 }, (_, index) => data[index * 4]!)
  }, picture)
}
