import { useEffect, useLayoutEffect, useState } from "react"

import { profile } from "../../content/profile"
import { DARK_APPEARANCE } from "../../lib/media"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { whenIdle } from "../../lib/whenIdle"
import { loadAir, withAir } from "./air"
import { applyFrame, createFrame, passFrame } from "./frame"
import type { SkyFrame } from "./frame"
import { locateVisitor } from "./locate"
import type { Whereabouts } from "./locate"
import { unitsFor } from "./measures"
import type { Units } from "./measures"
import type { Appearance } from "./palette"
import { distanceBetween } from "./place"
import type { Coordinates, Place } from "./place"
import { useTimeTravel } from "./useTimeTravel"
import { loadWeather, weatherAt } from "./weather"
import type { Conditions, Forecast } from "./weather"

const CLOCK_TICK = 10_000
const WEATHER_TICK = 5 * 60_000
/** Visitors closer than this, in kilometers, are under the same sky. */
const NEARBY = 50

const home = profile.location

/** The sky over one place, at the moment that is shown. */
export interface Sky {
  place: Place
  frame: SkyFrame
  /** What the weather is like in it. Null while it is unknown. */
  conditions: Conditions | null
  weather: Forecast | null
}

export interface Skies {
  now: number
  /** The moment that the skies are kept at. Null for now. */
  pinned: number | null
  pin: (moment: number | null) => void
  /** Whether time is running there, or back to now. */
  passing: boolean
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
 * Asks about a place once the page is idle, and again whenever the last answer goes stale.
 * Undefined until the first try is over, and null if it failed.
 */
function useLatest<Answer>(
  load: (place: Coordinates) => Promise<Answer | null>,
  place: Coordinates | null | undefined,
): Answer | null | undefined {
  const [answer, setAnswer] = useState<Answer | null>()

  useEffect(() => {
    if (!place) return
    let cancelled = false
    const refresh = async () => {
      if (cancelled || document.hidden) return
      const latest = await load(place)
      if (!cancelled) setAnswer((previous) => latest ?? previous ?? null)
    }
    void whenIdle().then(refresh)
    const timer = window.setInterval(refresh, WEATHER_TICK)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [load, place])

  return answer
}

/** The weather doesn't wait for the air. Undefined and null as in `useLatest`. */
function useForecast(place: Coordinates | null | undefined): Forecast | null | undefined {
  const weather = useLatest(loadWeather, place)
  const air = useLatest(loadAir, place)
  return weather && air ? withAir(weather, air) : weather
}

function skyOver(
  place: Place,
  weather: Forecast | null,
  { moment, now }: { moment: number; now: number },
  appearance: Appearance,
): Sky {
  const conditions = weather && weatherAt(weather, moment, now)
  return {
    place,
    frame: createFrame(moment, place, conditions?.cloud ?? 0, appearance),
    conditions,
    weather,
  }
}

/** The skies over the city and over the visitor, at the same moment. Null while prerendering. */
export function useSkies(): Skies | null {
  const now = useNow()
  const { moment, pinned, passing, pin } = useTimeTravel(now)
  const appearance = useMediaQuery(DARK_APPEARANCE) ? "dark" : "light"
  const homeWeather = useForecast(home) ?? null
  const visitor = useVisitor()
  const visitorWeather = useForecast(visitor)

  const settled = visitor === null || visitorWeather !== undefined
  const time = now === null || moment === null ? null : { moment, now }
  const homeSky = time && skyOver(home, homeWeather, time, appearance)
  // Without weather there is no telling the time there, nor anything to compare.
  const visitorSky =
    time && visitor && visitorWeather
      ? skyOver(
          { ...visitor, utcOffsetMinutes: visitorWeather.utcOffsetMinutes },
          visitorWeather,
          time,
          appearance,
        )
      : null
  const count = visitorSky ? "two" : "one"

  useLayoutEffect(() => {
    if (homeSky) (passing ? passFrame : applyFrame)(homeSky.frame)
  })

  // For the sheet, which waits its turn. See App.css.
  useLayoutEffect(() => {
    if (settled) document.documentElement.dataset.skies = count
  }, [settled, count])

  return (
    time &&
    homeSky && {
      now: time.now,
      pinned,
      pin,
      passing,
      home: homeSky,
      visitor: visitorSky,
      settled,
      units: unitsFor(visitor?.countryCode),
    }
  )
}
