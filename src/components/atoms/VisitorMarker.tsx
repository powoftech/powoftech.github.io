import type { CSSProperties } from "react"

import { copy } from "../../content/copy"
import { formatClock } from "../../features/sky/time"
import type { Sky } from "../../features/sky/useSky"

import "./VisitorMarker.css"

type VisitorMarkerProps = NonNullable<Sky["visitor"]>

/** The visitor's own time of day, as a second, smaller sun. The slider says the same aloud. */
export function VisitorMarker({ x, y, minutes }: VisitorMarkerProps) {
  return (
    <div
      aria-hidden="true"
      className="visitor-marker"
      // At night the name is right above, so the label goes to the side with more room.
      data-beside={y > 1 ? (x < 0.5 ? "right" : "left") : undefined}
      style={{ "--x": x.toFixed(4), "--y": y.toFixed(4) } as CSSProperties}
    >
      <span className="visitor-marker__dot" />
      <span className="visitor-marker__label">
        {copy.sky.visitor}, {formatClock(minutes)}
      </span>
    </div>
  )
}
