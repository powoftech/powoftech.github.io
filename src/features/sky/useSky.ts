import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { tween } from "../../lib/tween"
import { useMediaQuery } from "../../lib/useMediaQuery"
import { whenIdle } from "../../lib/whenIdle"
import { sunTimes } from "./astronomy"
import type { Moment } from "./describe"
import { applyFrame, createFrame, DARK_APPEARANCE, REDUCED_MOTION } from "./frame"
import type { SkyFrame } from "./frame"
import { instantAt, minutesIntoDay } from "./time"
import { loadWeather, weatherAt } from "./weather"
import type { DayWeather } from "./weather"

const CLOCK_TICK = 10_000
const RETURN_DURATION = 900

export interface Sky {
  frame: SkyFrame
  moment: Moment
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

/** The one place that knows what time the sky is showing. Null while prerendering. */
export function useSky(): Sky | null {
  const now = useNow()
  const weather = useWeather()
  const appearance = useMediaQuery(DARK_APPEARANCE) ? "dark" : "light"
  const [scrubbed, setScrubbed] = useState<number | null>(null)
  const cancelReturn = useRef(() => {})

  const live = scrubbed === null
  const sky = now === null ? null : describeSky(now, scrubbed, weather, appearance)

  useLayoutEffect(() => {
    if (sky) applyFrame(sky.frame)
  })

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-scrubbing", !live)
  }, [live])

  useEffect(() => () => cancelReturn.current(), [])

  if (!sky) return null

  return {
    ...sky,
    live,
    scrubTo(minutes) {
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

function describeSky(
  now: number,
  scrubbed: number | null,
  weather: DayWeather | null,
  appearance: "light" | "dark",
): Pick<Sky, "frame" | "moment"> {
  const nowMinutes = minutesIntoDay(now)
  const minutes = scrubbed ?? nowMinutes
  const instant = instantAt(now, minutes)
  const conditions = scrubbed === null && weather ? weather.current : weatherAt(weather, minutes)

  return {
    frame: createFrame(instant, minutes, conditions.cloud, appearance),
    moment: {
      minutes,
      tense: scrubbed === null ? "now" : minutes < nowMinutes ? "past" : "future",
      conditions,
      ...sunTimes(instant),
    },
  }
}
