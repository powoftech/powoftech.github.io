import { useEffect, useLayoutEffect, useState } from "react"

import { profile } from "../../content/profile"
import { DARK_APPEARANCE } from "../../lib/media"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { whenIdle } from "../../lib/whenIdle"
import { applyFrame, createFrame } from "./frame"
import type { SkyFrame } from "./frame"
import { locateVisitor } from "./locate"
import type { Whereabouts } from "./locate"
import { unitsFor } from "./measures"
import type { Units } from "./measures"
import type { Appearance } from "./palette"
import { distanceBetween } from "./place"
import type { Coordinates, Place } from "./place"
import { minutesIntoDay } from "./time"
import { loadWeather } from "./weather"
import type { DayWeather } from "./weather"

const CLOCK_TICK = 10_000
const WEATHER_TICK = 5 * 60_000
/** Visitors closer than this, in kilometers, are under the same sky. */
const NEARBY = 50

const home = profile.location

/** The present over one place. */
export interface Sky {
  frame: SkyFrame
  /** Minutes since midnight there. */
  minutes: number
  weather: DayWeather | null
}

export interface Skies {
  home: Sky
  /** Null until it is known, and for visitors who are nearby or can't be placed. */
  visitor: Sky | null
  /** Whether it has turned out if there is a second sky. */
  settled: boolean
  units: Units
}

/** The current time, ticking. Null while prerendering, when there is no "now" to show. */
function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null)

  useLayoutEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = window.setInterval(tick, CLOCK_TICK)
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [])

  return now
}

/** Undefined until the lookup is over, and null if there is no other place to show. */
function useVisitor(): Whereabouts | null | undefined {
  const [visitor, setVisitor] = useState<Whereabouts | null>()

  useEffect(() => {
    let cancelled = false
    void whenIdle()
      .then(locateVisitor)
      .then((found) => {
        if (!cancelled) setVisitor(found && distanceBetween(found, home) > NEARBY ? found : null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return visitor
}

/**
 * Asks for the weather once the page is idle, and again whenever the last answer goes stale.
 * Undefined until the first try is over, and null if it failed.
 */
function useWeather(place: Coordinates | null | undefined): DayWeather | null | undefined {
  const [weather, setWeather] = useState<DayWeather | null>()

  useEffect(() => {
    if (!place) return
    let cancelled = false
    const refresh = async () => {
      if (cancelled || document.hidden) return
      const latest = await loadWeather(place)
      if (!cancelled) setWeather((previous) => latest ?? previous ?? null)
    }
    void whenIdle().then(refresh)
    const timer = window.setInterval(refresh, WEATHER_TICK)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [place])

  return weather
}

function skyOver(
  place: Place,
  weather: DayWeather | null,
  now: number,
  appearance: Appearance,
): Sky {
  return {
    frame: createFrame(now, place, weather?.current.cloud ?? 0, appearance),
    minutes: minutesIntoDay(now, place),
    weather,
  }
}

/** The skies over the city and over the visitor, right now. Null while prerendering. */
export function useSkies(): Skies | null {
  const now = useNow()
  const appearance = useMediaQuery(DARK_APPEARANCE) ? "dark" : "light"
  const homeWeather = useWeather(home) ?? null
  const visitor = useVisitor()
  const visitorWeather = useWeather(visitor)

  const settled = visitor === null || visitorWeather !== undefined
  const homeSky = now === null ? null : skyOver(home, homeWeather, now, appearance)
  // Without weather there is no telling the time there, nor anything to compare.
  const visitorSky =
    now !== null && visitor && visitorWeather
      ? skyOver(
          { ...visitor, utcOffsetMinutes: visitorWeather.utcOffsetMinutes },
          visitorWeather,
          now,
          appearance,
        )
      : null
  const count = visitorSky ? "two" : "one"

  useLayoutEffect(() => {
    if (homeSky) applyFrame(homeSky.frame)
  })

  // For the sheet, which waits its turn. See App.css.
  useLayoutEffect(() => {
    if (settled) document.documentElement.dataset.skies = count
  }, [settled, count])

  return (
    homeSky && {
      home: homeSky,
      visitor: visitorSky,
      settled,
      units: unitsFor(visitor?.countryCode),
    }
  )
}
