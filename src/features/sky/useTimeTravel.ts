import { useState } from "react"

import { REDUCED_MOTION } from "../../lib/media"
import { useChase } from "../../lib/useChase"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { MINUTE } from "./time"

/**
 * Which moment the skies show. It is now, unless the visitor pins another one. Time then runs there,
 * as in a time-lapse, and back again once they let go of it.
 */
export function useTimeTravel(now: number | null) {
  const still = useMediaQuery(REDUCED_MOTION)
  const [pinned, setPinned] = useState<number | null>(null)
  const [passing, travel] = useChase(MINUTE)

  function pin(moment: number | null) {
    setPinned(moment)
    const origin = pinned ?? now
    if (origin !== null && moment !== pinned && !still) travel(origin, () => moment ?? Date.now())
  }

  return { moment: passing ?? pinned ?? now, pinned, passing: passing !== null, pin }
}
