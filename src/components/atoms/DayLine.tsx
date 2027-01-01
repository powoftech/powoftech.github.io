import { useId } from "react"

import { hourToX } from "../../features/sky/projection"
import { HOUR } from "../../features/sky/time"
import { useRolling } from "../../features/sky/useRolling"
import type { Course } from "../../features/sky/useRolling"
import { heightOnPath, smoothPath } from "../../lib/smoothPath"
import { DayMarker } from "./DayMarker"
import { placesAt } from "./dayPlaces"

import "./DayLine.css"

interface DayLineProps extends Course {
  /** Draws the line from the start whenever it changes. */
  name: string
  /** One for every hour of the day, as a share of the scale. */
  heights: readonly number[]
  now: number
  /** What to say about a moment of this day. */
  describe: (moment: number) => string
  /** Goes back to now from a pinned moment. */
  onUnpin?: () => void
}

/**
 * One measure of the weather over a day, midnight to midnight, with one moment pointed out. The
 * hours that are over are fainter.
 */
export function DayLine({ name, heights, now, describe, onUnpin, ...course }: DayLineProps) {
  const fading = useId()
  const { hour, nearest, lifted } = useRolling(course)
  const points = heights.map((height, index) => [hourToX(index) * 100, (1 - height) * 100] as const)
  const line = (
    <path className="day-line__stroke" d={smoothPath(points)} stroke={`url(#${fading})`} />
  )
  const x = hourToX(hour)
  const places = placesAt(x, heightOnPath(points, x * 100) / 100)
  const over = Math.min(1, Math.max(0, hourToX((now - course.midnight) / HOUR)))
  return (
    <div className="day-line" data-lifted={lifted || undefined}>
      <div aria-hidden="true" className="day-line__path" key={name} style={places.path}>
        <svg preserveAspectRatio="none" viewBox="0 0 100 100">
          {/* Not by the size of the line, because one that stays at zero has none. */}
          <linearGradient gradientUnits="userSpaceOnUse" id={fading} x1="0" x2="100" y1="0" y2="0">
            <stop className="day-line__over" offset={over} />
            <stop className="day-line__ahead" offset={over} />
          </linearGradient>
          {line}
        </svg>
      </div>
      <DayMarker
        label={describe(nearest)}
        line={line}
        name={describe(course.moment)}
        onUnpin={onUnpin}
        places={places}
      />
    </div>
  )
}
