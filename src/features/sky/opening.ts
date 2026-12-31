import { tween } from "../../lib/tween"
import { REDUCED_MOTION } from "./frame"
import { minutesAhead } from "./visitor"

/**
 * How the page opens, kept on <html> for CSS to follow:
 * - "travel": from the sky at the visitor's own time of day to the one over the city.
 * - "arrived": the journey is over.
 * - "rise": for visitors on the city's time. The sun comes up from behind the name, in CSS alone.
 *
 * There is no opening with reduced motion, or on a page opened at the contact links.
 */
type Opening = "travel" | "arrived" | "rise"

/** How long the visitor's own sky stays before it sets off, in milliseconds. */
const PAUSE = 300
/** The journey takes this long, plus a millisecond for every minute between the two clocks. */
const JOURNEY = 1400

const root = () => document.documentElement
const setOpening = (opening: Opening) => {
  root().dataset.opening = opening
}

/** Picks the opening before the first paint. Returns how many minutes back it starts. */
export function prepareOpening(now: number): number {
  if (window.location.hash || window.matchMedia(REDUCED_MOTION).matches) return 0
  const ahead = minutesAhead(now)
  setOpening(ahead === 0 ? "rise" : "travel")
  return ahead
}

/** Minutes between the sky as first painted and the present. Zero if there is no journey. */
export function pendingJourney(): number {
  const prerendering = typeof document === "undefined"
  return !prerendering && root().dataset.opening === "travel" ? minutesAhead(Date.now()) : 0
}

/** Calls `onStep` with the minutes left to go, down to zero. Returns a way to cancel. */
export function playJourney(ahead: number, onStep: (rewind: number) => void): () => void {
  let cancel = () => {}

  function setOff() {
    // In a background tab, wait until someone is looking.
    if (document.hidden) return
    document.removeEventListener("visibilitychange", setOff)
    const pause = window.setTimeout(() => {
      cancel = tween(JOURNEY + Math.abs(ahead), (progress) => {
        if (progress === 1) endOpening()
        onStep(ahead * (1 - progress))
      })
    }, PAUSE)
    cancel = () => window.clearTimeout(pause)
  }

  document.addEventListener("visibilitychange", setOff)
  setOff()

  return () => {
    document.removeEventListener("visibilitychange", setOff)
    cancel()
  }
}

/** Skips whatever is left, for a visitor who is already moving the sun. */
export function endOpening(): void {
  if (root().dataset.opening === "travel") setOpening("arrived")
  else if (root().dataset.opening === "rise") delete root().dataset.opening
}
