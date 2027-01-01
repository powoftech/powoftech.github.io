import { whenIdle } from "../../../lib/whenIdle"
import type { Renderer, Scene, View } from "./renderer"

const FRAME_INTERVAL = 1000 / 30
/** Gaps between frames longer than this, in milliseconds, mean the device is struggling. */
const SLOW_FRAME = 55
/** Net slow frames to put up with before lowering the quality. */
const PATIENCE = 15
const LOWEST_QUALITY = 0.5
/** How quickly the weather in the picture follows the real one, per second. */
const WEATHER_EASE = 2.5
/** Frames without movement after which the edge between two skies has come to rest. */
const AT_REST = 4

/** How fast the wind carries clouds, and a gust its streaks, in the shader's units per second. */
const CLOUD_SPEED = 0.03
const GUST_SPEED = 0.55
const GUSTY_CLOUD_SPEED = 0.22

type Carried = "drift" | "travel"
type Eased = "cloud" | "rain" | "snow" | "gust" | "dust"

/** A sky to draw, apart from what builds up while it is being drawn. */
export type StillScene = Omit<Scene, Carried> & {
  /** The real wind, from -1 for a gale to the left to 1 for one to the right. */
  wind: number
}

export interface SkySource {
  /** Where the first scene begins, as a fraction of the width. The second one ends there. */
  readEdge: () => number
  readScenes: () => readonly StillScene[]
}

export interface Animation {
  /** Draws the current scenes: with the next frame, or right away if the picture is still. */
  redraw: () => void
  stop: () => void
}

/** The renderer stays out of the main bundle: the sky is complete without it. */
const loadRenderer = () => import("./renderer")

/**
 * The parts of a picture that change gradually, rather than with the scene. Clouds that start out
 * drifted apart don't have the same shapes.
 */
function createMotion(drift: number) {
  const shown: Pick<Scene, Eased | Carried> = {
    cloud: 0,
    rain: 0,
    snow: 0,
    gust: 0,
    dust: 0,
    drift,
    travel: 0,
  }
  return (scene: StillScene, elapsed: number, still: boolean): Scene => {
    // Nothing is falling yet, so it can start out as the right kind.
    if (shown.rain < 0.01) shown.snow = scene.snow
    const blend = still ? 1 : 1 - Math.exp(-elapsed * WEATHER_EASE)
    for (const name of ["cloud", "rain", "snow", "gust", "dust"] as const) {
      shown[name] += (scene[name] - shown[name]) * blend
    }
    shown.drift += elapsed * (scene.wind * CLOUD_SPEED + shown.gust * GUSTY_CLOUD_SPEED)
    shown.travel += elapsed * Math.abs(shown.gust) * GUST_SPEED
    return { ...scene, ...shown }
  }
}

/**
 * Keeps the canvas showing the latest skies, at up to 30 frames a second, or at every frame while
 * the edge between them moves or time runs. Pauses while the canvas is out of view or the tab is hidden. With
 * `still`, it only draws when asked.
 *
 * On a slow device it first draws fewer pixels, and if that isn't enough it stops moving.
 */
export function animateSky(
  canvas: HTMLCanvasElement,
  { readEdge, readScenes }: SkySource,
  preferStill: boolean,
): Animation {
  const motions = [createMotion(0), createMotion(40)]
  let renderer: Renderer | null = null
  let stopped = false
  let visible = true
  let still = preferStill
  let quality = 1
  let slowFrames = 0
  let request = 0
  let previousFrame = 0
  let last = 0
  let edge = 0
  let due = false

  function draw(time: number) {
    if (!renderer) return
    due = false
    const elapsed = last ? Math.min(0.1, (time - last) / 1000) : 0
    edge = readEdge()
    last = time
    const views = readScenes().map((scene, index): View => ({
      scene: motions[index]!(scene, still ? 0 : elapsed, still),
      from: index === 0 ? edge : 0,
      to: index === 0 ? 1 : edge,
    }))
    renderer.draw(views, still ? 0 : time / 1000)
  }

  /** Draws a still picture, and keeps up with the edge until it stops moving. */
  function follow(time: number, rested = 0) {
    const before = edge
    draw(time)
    const quiet = edge === before ? rested + 1 : 0
    if (quiet < AT_REST) request = requestAnimationFrame((next) => follow(next, quiet))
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
      follow(performance.now())
    }
  }

  function loop(time: number) {
    request = requestAnimationFrame(loop)
    // While the page changes as well, the picture isn't to blame.
    if (previousFrame && !due) adaptTo(time - previousFrame)
    previousFrame = time
    if (still) return
    if (due || time - last >= FRAME_INTERVAL - 2 || readEdge() !== edge) draw(time)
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
      due = true
      if (!still) return
      cancelAnimationFrame(request)
      follow(performance.now())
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
