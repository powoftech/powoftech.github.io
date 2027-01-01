import { useEffect, useRef, useState } from "react"

import { createChase } from "./chase"

/** The longest gap between two frames that counts, in seconds. Nothing moves on in a hidden tab. */
const LONGEST_FRAME = 0.1

/** Where to go, as it is at the time of asking, and how many times faster than usual. */
interface Course {
  target: () => number
  hurry: number
}

/**
 * Goes after a target frame by frame, until it is within `close` of it. Two that start together from
 * the same place stay together. The place is null while nothing moves.
 */
export function useChase(close: number) {
  const [place, setPlace] = useState<number | null>(null)
  const course = useRef<Course>(null)
  const request = useRef(0)

  useEffect(
    () => () => {
      cancelAnimationFrame(request.current)
      request.current = 0
    },
    [],
  )

  /** Starts from a place, or takes the new course from wherever it is already. */
  function chase(from: number, target: () => number, hurry = 1) {
    course.current = { target, hurry }
    if (request.current) return
    const step = createChase(from, close)
    // From the first frame on, which is the same for all that start at once.
    let previous: number | null = null
    const run = (time: number) => {
      const elapsed = Math.min(LONGEST_FRAME, (time - (previous ?? time)) / 1000)
      previous = time
      const { target, hurry } = course.current!
      const next = step(target(), elapsed * hurry)
      request.current = next === null ? 0 : requestAnimationFrame(run)
      setPlace(next)
    }
    setPlace(from)
    request.current = requestAnimationFrame(run)
  }

  return [place, chase] as const
}
