import { useEffect, useState } from "react"
import type { RefObject } from "react"

/** True once the element has scrolled up past a line `offset` pixels from the top of the window. */
export function usePassedTop(target: RefObject<Element | null>, offset: number): boolean {
  const [passed, setPassed] = useState(false)

  useEffect(() => {
    if (!target.current) return
    const observer = new IntersectionObserver(
      ([entry]) => setPassed(!entry!.isIntersecting && entry!.boundingClientRect.bottom <= offset),
      // Everything below the line counts as in view, however far down. Otherwise a jump that skips
      // past the element would go from "not in view" to "not in view" and never be reported.
      { rootMargin: `-${offset}px 0px 1000000px` },
    )
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [target, offset])

  return passed
}
