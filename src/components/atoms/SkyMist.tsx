import type { CSSProperties } from "react"

import { skyVariables } from "../../features/sky/frame"
import type { SkyFrame } from "../../features/sky/frame"
import type { Effects, MeasureName } from "../../features/sky/measures"
import type { Side } from "../../features/sky/useExploring"

import "./SkyMist.css"

interface SkyMistProps {
  side: Side
  frame: SkyFrame
  effects: Effects
  /** The number that the sky is acting out. */
  acting: MeasureName | null
}

/**
 * Humid air over one sky, as thick as `--mist`, and polluted air, as thick as `--dust`. In front of
 * the clouds and behind the letters.
 */
export function SkyMist({ side, frame, effects, acting }: SkyMistProps) {
  const variables = {
    ...skyVariables(frame),
    "--mist": effects.mist,
    "--dust": effects.dust,
  } as CSSProperties
  return (
    <div
      aria-hidden="true"
      className="sky-mist"
      data-acting={acting ?? undefined}
      data-side={side}
      style={variables}
    />
  )
}
