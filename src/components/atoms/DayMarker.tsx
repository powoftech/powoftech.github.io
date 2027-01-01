import type { ReactNode } from "react"

import { copy } from "../../content/copy"
import type { Places } from "./dayPlaces"
import { Icon } from "./Icon"

import "./DayMarker.css"

interface DayMarkerProps {
  /** What it stands on, drawn in a square of 100 by 100. It is shown once more inside the drop. */
  line: ReactNode
  places: Places
  label: string
  /** The same once it has arrived. */
  name: string
  /** Goes back to now from a pinned moment. Makes the label a button. */
  onUnpin?: () => void
}

/**
 * Points out one moment on the line of a day: a thin line through the sky, with a label at the top
 * and a dot where it meets the line of the day. In motion the dot is a drop of glass, which
 * magnifies what is under it.
 */
export function DayMarker({ line, places, label, name, onUnpin }: DayMarkerProps) {
  return (
    <>
      <span className="day-marker__line" style={places.line} />
      <span className="day-marker__dot" style={places.dot} />
      <span aria-hidden="true" className="day-marker__drop" style={places.drop}>
        <span className="day-marker__lens" style={places.lens}>
          <svg preserveAspectRatio="none" viewBox="0 0 100 100">
            {line}
          </svg>
        </span>
      </span>
      {onUnpin ? (
        <button
          aria-label={`${name}, ${copy.sky.back}`}
          className="day-marker__label"
          onClick={onUnpin}
          style={places.label}
          type="button"
        >
          {label}
          <Icon name="close" size={12} />
        </button>
      ) : (
        <span aria-hidden="true" className="day-marker__label" style={places.label}>
          {label}
        </span>
      )}
    </>
  )
}
