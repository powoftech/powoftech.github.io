import { hexToRgb } from "../../lib/color"
import type { Point } from "../sky/frame"

/** A picture with four bytes for each pixel: red, green, blue and alpha. */
export interface Pixels {
  width: number
  height: number
  data: Uint8Array
}

export interface CloudScene {
  sun: Point
  /** From 0 to 1, as is `darkness`. */
  cloud: number
  darkness: number
  /** Clouds at another drift have other shapes. */
  drift: number
  lit: string
  shade: string
}

interface Size {
  /** Of the whole picture, in pixels. */
  width: number
  height: number
  /** How much of its width the sky has. The rest is for clouds that drift in. */
  skyWidth: number
  /** The height of the letters, as a fraction. Clouds thin out behind them. */
  letters: number
}

const fract = (value: number) => value - Math.floor(value)
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function smoothstep(from: number, to: number, value: number): number {
  const amount = clamp01((value - from) / (to - from))
  return amount * amount * (3 - 2 * amount)
}

/** A number from 0 to 1 that looks random, and is always the same for the same two. */
export function hash(x: number, y: number): number {
  let [a, b, c] = [fract(x * 0.1031), fract(y * 0.1031), fract(x * 0.1031)]
  const sum = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33)
  ;[a, b, c] = [a + sum, b + sum, c + sum]
  return fract((a + b) * c)
}

function noise(x: number, y: number): number {
  const [left, top] = [Math.floor(x), Math.floor(y)]
  const ease = (f: number) => f * f * f * (f * (f * 6 - 15) + 10)
  const [u, v] = [ease(x - left), ease(y - top)]
  return mix(
    mix(hash(left, top), hash(left + 1, top), u),
    mix(hash(left, top + 1), hash(left + 1, top + 1), u),
    v,
  )
}

function billows(x: number, y: number): number {
  let sum = 0
  for (let weight = 0.5; weight > 0.03; weight /= 2) {
    sum += weight * noise(x, y)
    ;[x, y] = [1.6 * x - 1.2 * y + 7.3, 1.2 * x + 1.6 * y + 7.3]
  }
  return sum
}

/**
 * The clouds of the site's animated sky, without a graphics card. This is `drawClouds` in
 * renderer/shaders.ts, worked out once for every pixel, and with the fading that the page adds.
 */
export function drawClouds(
  { sun, cloud, darkness, drift, lit, shade }: CloudScene,
  { width, height, skyWidth, letters }: Size,
): Pixels {
  const data = new Uint8Array(width * height * 4)
  const [light, dark] = [hexToRgb(lit), hexToRgb(shade)]
  const threshold = mix(0.74, 0.2, Math.sqrt(cloud))
  const strength = mix(0.9, 0.78, darkness) * smoothstep(0, 0.08, cloud)

  for (let row = 0; row < height; row++) {
    const y = (row + 0.5) / height
    const up = 1 - y
    // Clouds bunch up toward the horizon, as they do overhead.
    const depth = 1 / (up * 0.85 + 0.3)
    const fade =
      smoothstep(0, 0.3, up) * smoothstep(1, 0.8, y) * mix(0.3, 1, clamp01((up - letters) / 0.22))

    for (let column = 0; column < width; column++) {
      const x = (column + 0.5 - (width - skyWidth) / 2) / skyWidth
      const across = (((x - 0.5) * skyWidth) / height) * depth * 0.75 - drift
      const shape = billows(across, depth * 2.6)
      const alpha = smoothstep(threshold, threshold + 0.3, shape) * fade * strength
      if (alpha < 0.004) continue

      const [sunX, sunY] = [sun.x - x + 0.001, y - sun.y + 0.001]
      const reach = 0.22 / Math.hypot(sunX, sunY)
      const facing = shape - billows(across + sunX * reach, depth * 2.6 - sunY * reach)
      const brightness = clamp01(0.5 + facing * 2.4 + (0.5 - shape) * 0.7)
      const at = (row * width + column) * 4
      for (const channel of [0, 1, 2] as const) {
        data[at + channel] = Math.round(mix(dark[channel], light[channel], brightness) * 255)
      }
      data[at + 3] = Math.round(alpha * 255)
    }
  }
  return { width, height, data }
}
