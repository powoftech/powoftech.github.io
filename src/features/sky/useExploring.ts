import { useEffect, useEffectEvent, useRef, useState } from "react"
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react"

import type { MeasureName } from "./measures"
import { xToHour } from "./projection"
import { HOUR, minutesIntoDay, startOfDay } from "./time"
import type { Skies } from "./useSkies"
import { rangeOf } from "./weather"

/** Whose sky: the one over the city, or the one over the visitor. */
export type Side = "home" | "visitor"

const clamp = (value: number, [lowest, highest]: readonly [number, number]) =>
  Math.min(highest, Math.max(lowest, value))

/** Which side a pointer is over, and the hour of the day it is at there. */
function readPointer({ clientX, currentTarget }: MouseEvent<HTMLElement>) {
  const { left, width } = currentTarget.getBoundingClientRect()
  const edge = Number(getComputedStyle(currentTarget).getPropertyValue("--seam"))
  const x = (clientX - left) / width
  const side: Side = x < edge ? "visitor" : "home"
  return { side, hour: xToHour(side === "visitor" ? x / edge : (x - edge) / (1 - edge)) }
}

/**
 * What the visitor is looking into: one measure of the weather, one moment, and the side they made
 * wider. A mouse only has to point to read an hour, and pins it with a click, which takes the skies
 * there as well. A finger taps for either, so that it can still scroll the page.
 *
 * The moment is the same on both sides, so there it is another hour, and sometimes another day.
 */
export function useExploring(skies: Skies | null) {
  const [measure, setMeasure] = useState<MeasureName | null>(null)
  const [pointed, setPointed] = useState<number | null>(null)
  const [wide, setWide] = useState<Side | null>(null)
  const pressedBy = useRef("")
  const pinned = skies?.pinned ?? null
  const chosen = pinned ?? pointed

  /** An hour of the day that a side is in at some time, as far as there is a forecast for both. */
  function momentAt(side: Side, hour: number, { home, visitor }: Skies, time: number): number {
    const midnight = startOfDay(time, (side === "visitor" ? visitor! : home).place)
    const forecasts = [home.weather, visitor?.weather].filter((weather) => !!weather)
    return clamp(midnight + hour * HOUR, rangeOf(forecasts))
  }

  function pin(moment: number | null) {
    setPointed(null)
    skies?.pin(moment)
  }

  function close() {
    setMeasure(null)
    pin(null)
  }

  const closeByKey = useEffectEvent(({ key }: globalThis.KeyboardEvent) => {
    if (key === "Escape") close()
  })
  useEffect(() => {
    if (!measure) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => closeByKey(event)
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [measure])

  return {
    measure,
    chosen,
    /** Whether a mouse is reading the hours. */
    pointing: pointed !== null,
    /** Whether the skies are on their way to the moment that was chosen. */
    passing: skies?.passing ?? false,
    wide,
    /** Another measure is shown at the same moment, so that they can be compared. */
    toggle: (name: MeasureName) => (name === measure ? close() : setMeasure(name)),
    /** Only while a moment is pinned. */
    unpin: pinned === null ? undefined : () => pin(null),

    /** For the area of the sky. The sides hold still while a measure is open. */
    skyHandlers: {
      onPointerMove(event: PointerEvent<HTMLElement>) {
        if (event.pointerType !== "mouse" || !skies || pinned !== null) return
        const { side, hour } = readPointer(event)
        if (measure) setPointed(momentAt(side, hour, skies, skies.now))
        else setWide(side)
      },
      onPointerDown({ pointerType }: PointerEvent) {
        pressedBy.current = pointerType
      },
      // Not when the finger leaves, or the browser would click on the label that came up below it.
      onClick(event: MouseEvent<HTMLElement>) {
        if (!skies) return
        const { side, hour } = readPointer(event)
        // The line there can be that of another day by now.
        if (measure) pin(momentAt(side, hour, skies, pinned ?? skies.now))
        else if (pressedBy.current !== "mouse") setWide(side === wide ? null : side)
      },
      onPointerLeave({ pointerType }: PointerEvent) {
        if (pointerType === "mouse") setPointed(null)
      },
    },

    /** Not while pointing at a number, which would move away under the pointer. */
    onHeroLeave: ({ pointerType }: PointerEvent) => {
      if (pointerType === "mouse" && !measure) setWide(null)
    },

    /** Left and right go through the day of a side, starting from the current hour. */
    stepHour: (event: KeyboardEvent, side: Side) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (!measure || !skies || !by || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      const time = chosen ?? skies.now
      const hour = Math.floor(minutesIntoDay(time, skies[side]!.place) / 60) + by
      pin(momentAt(side, clamp(hour, [0, 23]), skies, time))
    },
  }
}

export type Exploring = ReturnType<typeof useExploring>
