import type { CSSProperties } from "react"

import { skyVariables } from "../../features/sky/frame"
import type { SkyFrame } from "../../features/sky/frame"
import type { Side } from "../../features/sky/useExploring"

import "./SkyBackdrop.css"

interface SkyBackdropProps {
  side: Side
  /** Without one, it has the colors of the page. See boot.ts. */
  frame?: SkyFrame
}

/** The colors of one sky, and of the ground below its horizon. */
export function SkyBackdrop({ side, frame }: SkyBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="sky-backdrop"
      data-side={side}
      style={frame && (skyVariables(frame) as CSSProperties)}
    >
      <div className="sky-backdrop__sky" />
      <div className="sky-backdrop__ground" />
    </div>
  )
}
