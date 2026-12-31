import { sunTimes } from "../../features/sky/astronomy"
import { sunPlace } from "../../features/sky/frame"
import { instantAt } from "../../features/sky/time"

import "./SunPath.css"

const STEPS = 80

/** The sun's way across the sky from sunrise to sunset, in percentages of its width and height. */
function arch(day: number): string {
  const times = sunTimes(day)
  const { sunrise, sunset } = times
  const points = Array.from({ length: STEPS + 1 }, (_, step) => {
    const minutes = sunrise + ((sunset - sunrise) * step) / STEPS
    const { x, y } = sunPlace(instantAt(day, minutes), times)
    return `${(x * 100).toFixed(2)} ${(y * 100).toFixed(2)}`
  })
  return `M${points.join("L")}`
}

interface SunPathProps {
  /** The instant the city's day began. */
  day: number
}

export function SunPath({ day }: SunPathProps) {
  return (
    <svg aria-hidden="true" className="sun-path" preserveAspectRatio="none" viewBox="0 0 100 100">
      <path d={arch(day)} />
    </svg>
  )
}
