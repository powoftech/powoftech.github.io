import type { RefObject } from "react"
import { flushSync } from "react-dom"

import { REDUCED_MOTION } from "./media"

const DURATION = 620
/** Between one part setting off and the next. */
const STAGGER = 45
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)"
const NAME = "glide"

const isGliding = (part: HTMLElement) => part.getAnimations().some(({ id }) => id === NAME)
const stop = (part: HTMLElement) =>
  part.getAnimations().forEach((animation) => animation.id === NAME && animation.cancel())

const pageLength = () => document.documentElement.scrollHeight

/**
 * Makes a change of layout in the root, and brings the target into view. Every part of the page that
 * is marked with `data-glide` moves from its old place on the screen to its new one. Parts are
 * matched by that name, so one element can hand over to another. The layouts themselves are left to
 * CSS. A change halfway through sets off from wherever the parts are. The new layout is in place once
 * the function returns. Until the last part is too, the root has `data-gliding`, for what has to wait
 * for that.
 */
export function useGlide(
  root: RefObject<HTMLElement | null>,
  target: RefObject<HTMLElement | null>,
): (change: () => void) => void {
  const show = (behavior?: ScrollBehavior) =>
    target.current?.scrollIntoView({ behavior, block: "nearest" })

  return (change) => {
    if (!root.current || window.matchMedia(REDUCED_MOTION).matches) {
      flushSync(change)
      return show()
    }
    const parts = () => [...document.querySelectorAll<HTMLElement>("[data-glide]")]

    const old = parts()
    const midway = old.some(isGliding)
    const places = new Map(old.map((part) => [part.dataset.glide, part.getBoundingClientRect()]))
    const oldLength = pageLength()

    const { dataset } = root.current
    dataset.gliding = ""
    flushSync(change)
    const current = parts()
    current.forEach(stop)
    // A page that is shorter now may end above where the parts set off. It goes to its new place
    // before they do, or they would make it longer again on their way. iPhones don't do that by
    // themselves, as other browsers do.
    const isShorter = pageLength() < oldLength
    if (isShorter) show("instant")

    const moving: Animation[] = []
    let waiting = 0
    for (const part of current) {
      const from = places.get(part.dataset.glide)
      const to = part.getBoundingClientRect()
      if (!from?.height || !to.height || (from.top === to.top && from.right === to.right)) continue
      // From the right, because that is where addresses line up. The same text is not exactly as
      // wide at another size, so only its height says how much larger it is.
      const start = `translate(${from.right - to.right}px, ${from.top - to.top}px) scale(${from.height / to.height})`
      moving.push(
        part.animate(
          [
            { transform: start, transformOrigin: "100% 0" },
            { transform: "none", transformOrigin: "100% 0" },
          ],
          {
            // What is around the root sets off at once.
            delay: midway || !root.current.contains(part) ? 0 : waiting++ * STAGGER,
            duration: DURATION,
            easing: EASE,
            fill: "backwards",
            id: NAME,
          },
        ),
      )
    }
    Promise.all(moving.map(({ finished }) => finished)).then(
      () => delete dataset.gliding,
      () => {
        // Turned around on the way. The parts arrive with the next change.
      },
    )
    if (!isShorter) show()
  }
}
