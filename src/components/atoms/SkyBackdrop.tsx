import type { CSSProperties } from "react"

import type { Side } from "../../features/sky/useExploring"

import "./SkyBackdrop.css"

interface SkyBackdropProps {
  side: Side
  /** The sky's CSS variables, unless they are the page's own. */
  variables?: CSSProperties
}

/** The colors of one sky, and of the ground below its horizon. */
export function SkyBackdrop({ side, variables }: SkyBackdropProps) {
  return (
    <div aria-hidden="true" className="sky-backdrop" data-side={side} style={variables}>
      <div className="sky-backdrop__sky" />
      <div className="sky-backdrop__ground" />
    </div>
  )
}
