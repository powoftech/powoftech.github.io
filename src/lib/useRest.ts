import { useEffect, useState } from "react"
import type { RefObject } from "react"
import { flushSync } from "react-dom"

/** The first thing that visitors do is one of these, with a mouse, a finger or a keyboard. */
const signs = ["scroll", "pointerdown", "keydown"]

/**
 * Notes where every endless animation is, on the element and in it. Once those are gone, the
 * function it returns brings everything from there to where it belongs, rather than with a jump.
 */
function holdBreath(element: Element): () => void {
  const held = element
    .getAnimations({ subtree: true })
    .map(({ effect }) => effect as KeyframeEffect)
    .filter((effect) => effect.getTiming().iterations === Infinity)
    .map(({ target, pseudoElement }) => {
      const { scale, translate } = getComputedStyle(target!, pseudoElement)
      return { target: target!, pseudoElement, from: { scale, translate } }
    })
  return () => {
    for (const { target, pseudoElement, from } of held) {
      target.animate([from, { scale: "none", translate: "none" }], {
        duration: 400,
        easing: "ease-out",
        pseudoElement,
      })
    }
  }
}

/**
 * True as soon as the visitor does anything, and from then on. Until that, the element can have
 * endless animations in CSS, of its scale or place, to get some attention.
 */
export function useRest(target: RefObject<Element | null>): boolean {
  const [resting, setResting] = useState(false)

  useEffect(() => {
    const listening = new AbortController()
    function rest() {
      listening.abort()
      const release = target.current && holdBreath(target.current)
      flushSync(() => setResting(true))
      release?.()
    }
    for (const sign of signs) {
      window.addEventListener(sign, rest, {
        capture: true,
        passive: true,
        signal: listening.signal,
      })
    }
    // A page that opens further down may have scrolled there before anyone was listening.
    const opening = requestAnimationFrame(() => window.scrollY > 0 && rest())
    return () => {
      cancelAnimationFrame(opening)
      listening.abort()
    }
  }, [target])

  return resting
}
