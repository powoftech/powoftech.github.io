import type { CSSProperties } from "react"

import "./Spinner.css"

const SPOKES = 8

/** Says that something is going on, beside words that say what. As large as those are. */
export function Spinner() {
  return (
    <svg aria-hidden="true" className="spinner" viewBox="0 0 16 16">
      {Array.from({ length: SPOKES }, (_, spoke) => (
        <line
          key={spoke}
          style={{ "--turn": spoke / SPOKES } as CSSProperties}
          transform={`rotate(${(spoke * 360) / SPOKES} 8 8)`}
          x1="8"
          x2="8"
          y1="1.25"
          y2="4.5"
        />
      ))}
    </svg>
  )
}
