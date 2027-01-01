import { useLayoutEffect, useRef } from "react"

import { REDUCED_MOTION } from "../../lib/media"
import { useChase } from "../../lib/useChase"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { HOUR, MINUTE } from "./time"

/** How much faster than time it is, unless it keeps time's pace. */
const HURRY = 6
/** It is put down just before it arrives, so that it settles while it lands. */
const LANDING = 12 * MINUTE
const LAST_HOUR = 23

export interface Course {
  /** When the day of the line begins. */
  midnight: number
  /** The moment to point out. */
  moment: number
  /** Whether it goes as fast as time does, to arrive together with the sky. */
  keepsPace: boolean
  /** Whether someone is holding it over the line. */
  held: boolean
}

/** What points out a moment on the line of a day rolls along that line when the moment changes. */
export function useRolling({ midnight, moment, keepsPace, held }: Course) {
  const still = useMediaQuery(REDUCED_MOTION)
  const [place, chase] = useChase(MINUTE)
  const last = useRef(moment)

  // Before the next picture, or it would show up at the end of its way first.
  useLayoutEffect(() => {
    const from = last.current
    last.current = moment
    if (Math.abs(moment - from) >= MINUTE) chase(from, () => moment, keepsPace ? 1 : HURRY)
  })

  const at = still ? moment : (place ?? moment)
  // On its way from another day, it waits at the end of this one.
  const hour = Math.min(LAST_HOUR, Math.max(0, (at - midnight) / HOUR))
  const arrived = !keepsPace || Math.abs(midnight + hour * HOUR - moment) <= HOUR / 2
  return {
    /** The hour of the day that it is at, with a fraction. */
    hour,
    /** The moment to tell about. While time runs, it counts through the hours on the way. */
    nearest: arrived ? moment : midnight + Math.round(hour) * HOUR,
    /** Whether it is moving, or in someone's hand. */
    lifted: !still && (held || Math.abs(at - moment) > LANDING),
  }
}
