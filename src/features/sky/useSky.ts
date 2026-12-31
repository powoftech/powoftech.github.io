import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { tween } from "../../lib/tween"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { whenIdle } from "../../lib/whenIdle"
import type { Moment } from "./describe"
import { applyFrame, createFrame, DARK_APPEARANCE, REDUCED_MOTION, sunPlace } from "./frame"
import type { Place, SkyFrame } from "./frame"
import { endOpening, pendingJourney, playJourney } from "./opening"
import type { Appearance } from "./palette"
import { instantAt, minutesIntoDay } from "./time"
import { minutesAhead, visitorMinutes } from "./visitor"
import { clearSky, loadWeather, weatherAt } from "./weather"
import type { DayWeather } from "./weather"

const CLOCK_TICK = 10_000
const RETURN_DURATION = 900

export interface Sky {
  frame: SkyFrame
  moment: Moment
  /** The visitor's own time of day, on the path of the sun. Null when it is the city's time. */
  visitor: (Place & { minutes: number }) | null
  /** False while the visitor is looking at another time of day. */
  live: boolean
  /** Shows another time today, in minutes since the city's midnight. */
  scrubTo: (minutes: number) => void
  /** Plays the sky back to the present. */
  returnToNow: () => void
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

/** Asks for the weather once the page is idle, and again whenever the last answer goes stale. */
function useWeather(): DayWeather | null {
  const [weather, setWeather] = useState<DayWeather | null>(null)

  useEffect(() => {
    let cancelled = false
    const refresh = async () => {
      if (cancelled || document.hidden) return
      const latest = await loadWeather()
      if (!cancelled && latest) setWeather(latest)
    }
    void whenIdle().then(refresh)
    const timer = window.setInterval(refresh, 5 * 60_000)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [])

  return weather
}

/** Plays the page's opening. Returns how many minutes of it are left, and a way to skip them. */
function useOpening(): [rewind: number, skip: () => void] {
  const [rewind, setRewind] = useState(pendingJourney)
  const cancel = useRef(() => {})

  useLayoutEffect(() => {
    const ahead = pendingJourney()
    if (ahead === 0) return
    cancel.current = playJourney(ahead, setRewind)
    return () => cancel.current()
  }, [])

  function skip() {
    cancel.current()
    endOpening()
    setRewind(0)
  }

  return [rewind, skip]
}

/** The one place that knows what time the sky is showing. Null while prerendering. */
export function useSky(): Sky | null {
  const now = useNow()
  const weather = useWeather()
  const appearance = useMediaQuery(DARK_APPEARANCE) ? "dark" : "light"
  const [rewind, skipOpening] = useOpening()
  const [scrubbed, setScrubbed] = useState<number | null>(null)
  const cancelReturn = useRef(() => {})

  const live = scrubbed === null
  const moving = !live || rewind !== 0
  const sky = now === null ? null : describeSky({ now, scrubbed, rewind, weather, appearance })

  useLayoutEffect(() => {
    if (sky) applyFrame(sky.frame)
  })

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-scrubbing", moving)
  }, [moving])

  useEffect(() => () => cancelReturn.current(), [])

  if (!sky) return null

  return {
    ...sky,
    live,
    scrubTo(minutes) {
      skipOpening()
      cancelReturn.current()
      setScrubbed(minutes)
    },
    returnToNow() {
      cancelReturn.current()
      if (scrubbed === null || window.matchMedia(REDUCED_MOTION).matches) {
        setScrubbed(null)
        return
      }
      cancelReturn.current = tween(RETURN_DURATION, (progress) => {
        const now = minutesIntoDay(Date.now())
        setScrubbed(progress < 1 ? scrubbed + (now - scrubbed) * progress : null)
      })
    },
  }
}

interface SkyState {
  now: number
  /** The minute of today chosen by the visitor, if any. */
  scrubbed: number | null
  /** How far back the opening still has the sky. The words are about the present all along. */
  rewind: number
  weather: DayWeather | null
  appearance: Appearance
}

function describeSky(state: SkyState): Pick<Sky, "frame" | "moment" | "visitor"> {
  const { now, scrubbed, rewind, weather, appearance } = state
  const nowMinutes = minutesIntoDay(now)
  const minutes = scrubbed ?? nowMinutes
  const instant = instantAt(now, minutes)
  const conditions = scrubbed === null && weather ? weather.current : weatherAt(weather, minutes)
  const ahead = minutesAhead(now)
  const theirs = visitorMinutes(minutes, ahead)

  // Clouds only gather once the sky has arrived, so that they can do so gradually.
  const frame =
    rewind === 0
      ? createFrame(instant, conditions.cloud, appearance)
      : createFrame(instantAt(now, visitorMinutes(minutes, rewind)), clearSky.cloud, appearance)

  return {
    frame,
    moment: {
      minutes,
      tense: scrubbed === null ? "now" : minutes < nowMinutes ? "past" : "future",
      conditions,
      ahead,
      ...frame.times,
    },
    visitor:
      ahead === 0 ? null : { minutes: theirs, ...sunPlace(instantAt(now, theirs), frame.times) },
  }
}
