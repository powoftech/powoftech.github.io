import { useEffect, useState } from "react"
import type { KeyboardEvent, PointerEvent } from "react"

import type { MeasureName } from "./measures"
import { xToHour } from "./projection"
import { MINUTES_PER_DAY } from "./time"

/** Whose sky: the one over the city, or the one over the visitor. */
export type Side = "home" | "visitor"

const LAST_HOUR = MINUTES_PER_DAY / 60 - 1

/** Which side a pointer is over, and the hour of the day it is at there. */
function readPointer({ clientX, currentTarget }: PointerEvent<HTMLElement>) {
  const { left, width } = currentTarget.getBoundingClientRect()
  const edge = Number(getComputedStyle(currentTarget).getPropertyValue("--seam"))
  const x = (clientX - left) / width
  const side: Side = x < edge ? "visitor" : "home"
  return { side, hour: xToHour(side === "visitor" ? x / edge : (x - edge) / (1 - edge)) }
}

/**
 * What the visitor is looking into: one measure of the weather, one hour of the day, and the side
 * they made wider. A mouse only has to point. A finger taps, so that it can still scroll the page.
 */
export function useExploring() {
  const [measure, setMeasure] = useState<MeasureName | null>(null)
  const [hour, setHour] = useState<number | null>(null)
  const [wide, setWide] = useState<Side | null>(null)

  function look(next: MeasureName | null) {
    setMeasure(next)
    setHour(null)
  }

  useEffect(() => {
    if (!measure) return
    const close = ({ key }: globalThis.KeyboardEvent) => {
      if (key === "Escape") look(null)
    }
    document.addEventListener("keydown", close)
    return () => document.removeEventListener("keydown", close)
  }, [measure])

  return {
    measure,
    hour,
    wide,
    toggle: (name: MeasureName) => look(name === measure ? null : name),

    /** For the area of the sky. The sides hold still while a measure is open. */
    skyHandlers: {
      onPointerMove(event: PointerEvent<HTMLElement>) {
        if (event.pointerType !== "mouse") return
        const pointer = readPointer(event)
        if (measure) setHour(pointer.hour)
        else setWide(pointer.side)
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === "mouse") return
        const pointer = readPointer(event)
        if (measure) setHour(pointer.hour)
        else setWide(pointer.side === wide ? null : pointer.side)
      },
      onPointerLeave({ pointerType }: PointerEvent) {
        if (pointerType === "mouse") setHour(null)
      },
    },

    /** Not while pointing at a number, which would move away under the pointer. */
    onHeroLeave: ({ pointerType }: PointerEvent) => {
      if (pointerType === "mouse" && !measure) setWide(null)
    },

    /** Left and right move through the day, starting from the current hour. */
    stepHour: (event: KeyboardEvent, currentHour: number) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (!measure || !by || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      setHour(Math.min(LAST_HOUR, Math.max(0, (hour ?? currentHour) + by)))
    },
  }
}

export type Exploring = ReturnType<typeof useExploring>
