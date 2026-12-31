import { whenIdle } from "../../../lib/whenIdle"
import type { Renderer, Scene } from "./renderer"

const FRAME_INTERVAL = 1000 / 30
/** Gaps between frames longer than this, in milliseconds, mean the device is struggling. */
const SLOW_FRAME = 55
/** Net slow frames to put up with before lowering the quality. */
const PATIENCE = 15
const LOWEST_QUALITY = 0.5
/** How quickly clouds and rain build up when the weather changes, per second. */
const WEATHER_EASE = 2.5

export interface Animation {
  /** Draws the current scene once. Only needed when the picture is still. */
  redraw: () => void
  stop: () => void
}

/** The renderer stays out of the main bundle: the sky is complete without it. */
const loadRenderer = () => import("./renderer")

/**
 * Keeps the canvas showing the latest scene, at up to 30 frames a second. Pauses while the canvas
 * is out of view or the tab is hidden. With `still`, it only draws when asked.
 *
 * On a slow device it first draws fewer pixels, and if that isn't enough it stops moving.
 */
export function animateSky(
  canvas: HTMLCanvasElement,
  readScene: () => Scene,
  preferStill: boolean,
): Animation {
  const shown = { cloud: 0, rain: 0 }
  let renderer: Renderer | null = null
  let stopped = false
  let visible = true
  let still = preferStill
  let quality = 1
  let slowFrames = 0
  let request = 0
  let previousFrame = 0
  let last = 0

  function draw(time: number) {
    if (!renderer) return
    const scene = readScene()
    const elapsed = last ? Math.min(0.1, (time - last) / 1000) : 0
    const blend = still ? 1 : 1 - Math.exp(-elapsed * WEATHER_EASE)
    shown.cloud += (scene.cloud - shown.cloud) * blend
    shown.rain += (scene.rain - shown.rain) * blend
    last = time
    renderer.draw({ ...scene, ...shown }, still ? 0 : time / 1000)
  }

  function adaptTo(gap: number) {
    slowFrames = Math.max(0, slowFrames + (gap > SLOW_FRAME ? 1 : -1))
    if (slowFrames < PATIENCE) return
    slowFrames = 0
    if (quality > LOWEST_QUALITY) {
      quality = LOWEST_QUALITY
      renderer?.resize(quality)
    } else {
      still = true
      cancelAnimationFrame(request)
      draw(performance.now())
    }
  }

  function loop(time: number) {
    request = requestAnimationFrame(loop)
    if (previousFrame) adaptTo(time - previousFrame)
    previousFrame = time
    if (still) return
    if (time - last >= FRAME_INTERVAL - 2) draw(time)
  }

  function resume() {
    cancelAnimationFrame(request)
    previousFrame = 0
    if (renderer && visible && !document.hidden && !still) request = requestAnimationFrame(loop)
  }

  function giveUp() {
    cancelAnimationFrame(request)
    renderer = null
    canvas.removeAttribute("data-ready")
  }

  const resizes = new ResizeObserver(() => {
    renderer?.resize(quality)
    draw(performance.now())
  })
  const sightings = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting
    resume()
  })

  async function start() {
    await whenIdle()
    const { createRenderer } = await loadRenderer()
    const created = await createRenderer(canvas)
    if (stopped || !created) return
    renderer = created
    resizes.observe(canvas)
    sightings.observe(canvas)
    document.addEventListener("visibilitychange", resume)
    canvas.addEventListener("webglcontextlost", giveUp)
    canvas.setAttribute("data-ready", "")
  }
  void start()

  return {
    redraw() {
      if (still) draw(performance.now())
    },
    stop() {
      stopped = true
      cancelAnimationFrame(request)
      resizes.disconnect()
      sightings.disconnect()
      document.removeEventListener("visibilitychange", resume)
      canvas.removeEventListener("webglcontextlost", giveUp)
    },
  }
}
