import { useRef } from "react"
import type { PointerEvent } from "react"

/** How far a finger has to move sideways to mean it, in pixels. */
const SLOP = 6

interface Touch {
  x: number
  y: number
  /** The latest value asked for, until it is clear whether it was meant. */
  held: number | null
}

/**
 * Holds back a slider's changes until a touch turns out to be for the slider. Browsers move the
 * thumb as soon as a finger lands, even when the finger goes on to scroll the page.
 */
export function useDeliberateTouch(apply: (value: number) => void) {
  const touch = useRef<Touch>(null)

  function accept() {
    const held = touch.current?.held ?? null
    touch.current = null
    if (held !== null) apply(held)
  }

  return {
    /** Takes every change of the slider, and passes on the ones that were meant. */
    change: (value: number) => {
      if (touch.current) touch.current.held = value
      else apply(value)
    },
    handlers: {
      onPointerDown({ pointerType, clientX, clientY }: PointerEvent) {
        touch.current = pointerType === "touch" ? { x: clientX, y: clientY, held: null } : null
      },
      onPointerMove({ clientX, clientY }: PointerEvent) {
        if (!touch.current) return
        const sideways = Math.abs(clientX - touch.current.x)
        if (sideways > SLOP && sideways > Math.abs(clientY - touch.current.y)) accept()
      },
      onPointerUp: accept,
      // The browser has taken over to scroll the page.
      onPointerCancel() {
        touch.current = null
      },
    },
  }
}
