import type { CSSProperties, Ref } from "react"

import { copy } from "../../content/copy"
import { sunAt } from "../../features/sky/astronomy"
import { describeSliderValue } from "../../features/sky/describe"
import { altitudeToY, HORIZON, INSET, minutesToX } from "../../features/sky/projection"
import { instantAt, MINUTES_PER_DAY } from "../../features/sky/time"
import type { Sky } from "../../features/sky/useSky"

import "./DayScrubber.css"

/** Minutes moved by one press of an arrow key. */
const STEP = 10
const LAST = MINUTES_PER_DAY - STEP

/** The sun's path across today, in percentages of the hero, running on to both edges. */
function arcPath(day: number): string {
  const points = Array.from({ length: 97 }, (_, index) => {
    const minutes = (index / 96) * MINUTES_PER_DAY
    const { altitude } = sunAt(instantAt(day, minutes))
    return [minutesToX(minutes) * 100, altitudeToY(altitude) * 100] as const
  })
  const path = points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")
  return `M0 ${points[0]![1].toFixed(2)}L${path}L100 ${points.at(-1)![1].toFixed(2)}`
}

interface DayScrubberProps {
  /** Null while prerendering. The sun is then placed by CSS alone. */
  sky: Sky | null
  inputRef: Ref<HTMLInputElement>
}

/** Today's path of the sun. Drag the sun, or use the arrow keys, to see another time of day. */
export function DayScrubber({ sky, inputRef }: DayScrubberProps) {
  return (
    <div className="day-scrubber" style={{ "--inset": INSET } as CSSProperties}>
      <span className="day-scrubber__horizon" style={{ top: `${HORIZON * 100}%` }} />
      {sky && (
        <svg
          aria-hidden="true"
          className="day-scrubber__arc"
          preserveAspectRatio="none"
          viewBox="0 0 100 100"
        >
          <path d={arcPath(instantAt(sky.frame.instant, 0))} />
        </svg>
      )}
      <span className="day-scrubber__sun" />
      {sky && (
        <input
          aria-label={copy.sky.scrubber}
          aria-valuetext={describeSliderValue(sky.moment)}
          className="day-scrubber__input"
          max={LAST}
          min={0}
          onChange={(event) => sky.scrubTo(event.currentTarget.valueAsNumber)}
          onKeyDown={(event) => {
            if (event.key === "Escape") sky.returnToNow()
          }}
          ref={inputRef}
          step={STEP}
          type="range"
          value={Math.min(LAST, Math.round(sky.moment.minutes / STEP) * STEP)}
        />
      )}
    </div>
  )
}
