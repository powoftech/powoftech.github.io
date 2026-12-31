import { useEffect, useEffectEvent, useRef } from "react"

import { useMediaQuery } from "../../lib/useMediaQuery"
import { moonAt, siderealTime } from "./astronomy"
import { REDUCED_MOTION } from "./frame"
import { cloudColors } from "./palette"
import { animateSky } from "./renderer/animate"
import type { Animation } from "./renderer/animate"
import type { Scene } from "./renderer/renderer"
import type { Sky } from "./useSky"

import "./SkyCanvas.css"

function toScene({ frame, moment }: Sky): Scene {
  const { cloud, rain } = moment.conditions
  return {
    sunX: frame.sunX,
    sunY: frame.sunY,
    moon: moonAt(frame.instant),
    sidereal: siderealTime(frame.instant),
    darkness: frame.darkness,
    cloud,
    rain,
    ...cloudColors(frame.colors, frame.darkness, rain, frame.appearance),
  }
}

interface SkyCanvasProps {
  sky: Sky
}

/** Stars, moon, clouds and rain, drawn over the CSS sky. Decorative, and optional. */
export function SkyCanvas({ sky }: SkyCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const animation = useRef<Animation>(null)
  const still = useMediaQuery(REDUCED_MOTION)
  const readScene = useEffectEvent(() => toScene(sky))

  useEffect(() => {
    animation.current = animateSky(canvas.current!, () => readScene(), still)
    return () => animation.current?.stop()
  }, [still])

  useEffect(() => animation.current?.redraw(), [sky])

  return <canvas aria-hidden="true" className="sky-canvas" ref={canvas} />
}
