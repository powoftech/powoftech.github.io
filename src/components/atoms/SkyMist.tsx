import type { CSSProperties } from "react"

import type { Side } from "../../features/sky/useExploring"

import "./SkyMist.css"

interface SkyMistProps {
  side: Side
  variables?: CSSProperties
}

/** Humid air over one sky, as thick as `--mist`. In front of the clouds and behind the letters. */
export function SkyMist({ side, variables }: SkyMistProps) {
  return <div aria-hidden="true" className="sky-mist" data-side={side} style={variables} />
}
