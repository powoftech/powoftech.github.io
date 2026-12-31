import type { CSSProperties } from "react"

import { hourToX } from "../../features/sky/projection"
import { smoothPath } from "../../lib/smoothPath"

import "./DayLine.css"

interface DayLineProps {
  /** One for every hour of the day, as a share of the scale. */
  heights: readonly number[]
  /** The hour to point out. */
  hour: number
  label: string
}

/** One measure of the weather over the day, midnight to midnight, with one hour pointed out. */
export function DayLine({ heights, hour, label }: DayLineProps) {
  const place = { "--x": hourToX(hour), "--y": 1 - heights[hour]! } as CSSProperties
  const line = heights.map((height, index) => [hourToX(index) * 100, (1 - height) * 100] as const)
  return (
    <div aria-hidden="true" className="day-line">
      <svg className="day-line__path" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d={smoothPath(line)} />
      </svg>
      <span className="day-line__dot" style={place} />
      <span className="day-line__label" style={place}>
        {label}
      </span>
    </div>
  )
}
