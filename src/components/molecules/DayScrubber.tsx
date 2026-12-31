import type { CSSProperties, KeyboardEvent, Ref } from "react"

import { copy } from "../../content/copy"
import { describeSliderValue } from "../../features/sky/describe"
import { DIP, EDGE, xToMinutes } from "../../features/sky/projection"
import { MINUTES_PER_DAY } from "../../features/sky/time"
import type { Sky } from "../../features/sky/useSky"
import { useDeliberateTouch } from "../../lib/useDeliberateTouch"

import "./DayScrubber.css"

/** Keys land on whole marks, this many minutes apart. */
const MARK = 10
const LAST_MARK = MINUTES_PER_DAY - MARK

/** Minutes moved by one press. */
const steps: Record<string, number> = {
  ArrowLeft: -MARK,
  ArrowDown: -MARK,
  ArrowRight: MARK,
  ArrowUp: MARK,
  PageDown: -60,
  PageUp: 60,
  Home: -MINUTES_PER_DAY,
  End: MINUTES_PER_DAY,
}

function step(minutes: number, by: number): number {
  const marks = minutes / MARK
  const from = (by > 0 ? Math.floor(marks) : Math.ceil(marks)) * MARK
  return Math.min(LAST_MARK, Math.max(0, from + by))
}

interface DayScrubberProps {
  sky: Sky
  ref: Ref<HTMLInputElement>
}

/**
 * Drag the sun, or use the keyboard, to see another time of day. A native slider laid invisibly
 * over the sky. Its value is a place, not a time: time doesn't pass evenly across the sky, and
 * this way the thumb always sits exactly on the sun.
 */
export function DayScrubber({ sky, ref }: DayScrubberProps) {
  const { frame, moment } = sky
  const { change, handlers } = useDeliberateTouch((x) => {
    const minutes = Math.round(xToMinutes(x, frame.times))
    sky.scrubTo(Math.min(MINUTES_PER_DAY - 1, minutes))
  })

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") sky.returnToNow()
    const by = steps[event.key]
    if (by === undefined || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    sky.scrubTo(step(moment.minutes, by))
  }

  return (
    <input
      aria-label={copy.sky.scrubber}
      aria-valuetext={describeSliderValue(moment)}
      className="day-scrubber"
      max={1 - EDGE}
      min={EDGE}
      onChange={(event) => change(event.currentTarget.valueAsNumber)}
      onKeyDown={handleKeyDown}
      ref={ref}
      step="any"
      style={{ "--dip": DIP, "--edge": EDGE } as CSSProperties}
      type="range"
      value={frame.place.x}
      {...handlers}
    />
  )
}
