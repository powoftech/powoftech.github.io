import { useEffect, useEffectEvent, useRef } from "react"

import { REDUCED_MOTION } from "../../lib/media"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { moonAt, siderealTime } from "./astronomy"
import { windStrength } from "./measures"
import type { Effects } from "./measures"
import { cloudColors } from "./palette"
import { animateSky } from "./renderer/animate"
import type { Animation, StillScene } from "./renderer/animate"
import type { Sky } from "./useSkies"
import type { Conditions } from "./weather"

import "./SkyCanvas.css"

/** A sky, and what it is acting out. */
export interface ActingSky {
  sky: Sky
  effects: Effects
  /** The hour that is being acted out. */
  shown: Conditions | null
}

function toScene({ sky: { frame, weather }, effects, shown }: ActingSky): StillScene {
  const now = weather?.current
  return {
    sun: frame.point,
    moon: moonAt(frame.instant, frame.place),
    latitude: frame.place.latitude,
    sidereal: siderealTime(frame.instant, frame.place),
    darkness: frame.darkness,
    cloud: now?.cloud ?? 0,
    rain: effects.falling ?? now?.rain ?? 0,
    snow: shown?.snow ? 1 : 0,
    wind: now ? windStrength(now) : 0,
    gust: effects.lean,
    ...cloudColors(frame.colors, frame.darkness, now?.rain ?? 0, frame.appearance),
  }
}

interface SkyCanvasProps {
  /** From right to left. The edge between them is `--seam`. */
  skies: readonly ActingSky[]
}

/** Stars, moon, clouds, wind and whatever falls, drawn over the CSS skies. Decorative, optional. */
export function SkyCanvas({ skies }: SkyCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const animation = useRef<Animation>(null)
  const still = useMediaQuery(REDUCED_MOTION)
  const readScenes = useEffectEvent(() => skies.map(toScene))

  useEffect(() => {
    const element = canvas.current!
    const style = getComputedStyle(element)
    animation.current = animateSky(
      element,
      {
        readEdge: () => Number(style.getPropertyValue("--seam")),
        readScenes: () => readScenes(),
      },
      still,
    )
    return () => animation.current?.stop()
  }, [still])

  useEffect(() => animation.current?.redraw())

  return <canvas aria-hidden="true" className="sky-canvas" ref={canvas} />
}
