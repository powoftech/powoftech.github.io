import type { CSSProperties, Ref } from "react"

import { copy } from "../../content/copy"
import { describeHour, describeNow, hourIn } from "../../features/sky/describe"
import { inkVariables, skyVariables } from "../../features/sky/frame"
import { atRest, formatMeasure, measures, valuesOf } from "../../features/sky/measures"
import type { Effects, Units } from "../../features/sky/measures"
import { daysFrom, HOUR, startOfDay } from "../../features/sky/time"
import type { Exploring, Side } from "../../features/sky/useExploring"
import type { Sky } from "../../features/sky/useSkies"
import { dayFrom, hourAt } from "../../features/sky/weather"
import { DayLine } from "../atoms/DayLine"
import { Sun } from "../atoms/Sun"
import { PlaceWeather } from "../molecules/PlaceWeather"
import { SunlitName } from "../molecules/SunlitName"

import "./SkyPane.css"

interface SkyPaneProps {
  side: Side
  city: string
  /** Null while prerendering. `detail` is shown instead of the time then. */
  sky: Sky | null
  now: number
  detail: string
  /** Whether there is another side. */
  shared: boolean
  /** Whether the numbers may be shown yet. */
  complete: boolean
  units: Units
  exploring: Exploring
  effects?: Effects
  /** Both ends of the scale for the line, shared with the other side. */
  scale: readonly [bottom: number, top: number] | null
  headingRef?: Ref<HTMLHeadingElement>
}

/** One side of the sky, in front of the clouds: the sun, the name, and the weather in words. */
export function SkyPane(props: SkyPaneProps) {
  const {
    side,
    city,
    sky,
    now,
    detail,
    shared,
    complete,
    units,
    exploring,
    effects = atRest,
    scale,
    headingRef,
  } = props
  const { measure, chosen, pointing, passing, toggle, stepHour, unpin } = exploring
  const weather = sky?.weather ?? null
  const ink = sky ? (inkVariables(sky.frame) as CSSProperties) : undefined
  const shown = weather && (chosen === null ? weather.current : hourAt(weather, chosen))

  function describe() {
    if (!sky) return detail
    const focus = { measure, units }
    return chosen === null ? describeNow(sky, now, focus) : describeHour(sky, chosen, focus)
  }

  /** At the same moment, it can be another day here than where the visitor looks. */
  function introduce() {
    const day = sky && chosen !== null ? daysFrom(now, chosen, sky.place) : 0
    if (day === 0) return copy.sky[side]
    return day < 0 ? copy.sky.yesterday : copy.sky.tomorrow
  }

  function drawLine() {
    if (!sky || !measure || !weather || !scale) return null
    const { place } = sky
    const { value } = measures[measure]
    const moment = chosen ?? now
    const midnight = startOfDay(moment, place)
    const values = valuesOf(measure, dayFrom(weather, midnight), units)
    if (values.length === 0) return null
    const [bottom, top] = scale

    function describeMoment(at: number) {
      const isNow = chosen === null && at === moment
      const amount = value(isNow ? weather!.current : hourAt(weather!, at), units)
      const known = amount ?? values[Math.floor((at - midnight) / HOUR)]!
      const when = isNow ? copy.sky.now : `at ${hourIn(place, at)}`
      return `${formatMeasure(measure!, known, units)} ${when}`
    }

    // In a layer of its own, because all it has to know about the sky is the color of its ink.
    return (
      <div className="sky-pane__line" style={ink}>
        <DayLine
          describe={describeMoment}
          heights={values.map((value) => (value - bottom) / (top - bottom))}
          held={pointing}
          keepsPace={passing && !pointing}
          midnight={midnight}
          moment={moment}
          // Another day draws its own line.
          name={`${measure} ${midnight}`}
          now={now}
          onUnpin={unpin}
        />
      </div>
    )
  }

  const variables = {
    ...(sky && skyVariables(sky.frame)),
    "--level": effects.level,
    "--lean": effects.lean,
    "--rings": effects.rings,
  } as CSSProperties

  return (
    <div className="sky-pane" data-acting={measure ?? undefined} data-side={side}>
      <div className="sky-pane__sky" style={variables}>
        <Sun />
        <SunlitName headingRef={headingRef} />
      </div>
      {drawLine()}
      {/* These know no more than they need, so that they can rest while time is running. */}
      <div className="sky-pane__words" style={ink}>
        {/* Sharing the screen leaves less room. A new element never counts as a shift in layout. */}
        <PlaceWeather
          key={shared ? "half" : "whole"}
          conditions={complete ? shown : null}
          detail={describe()}
          onKeyDown={(event) => stepHour(event, side)}
          onPress={toggle}
          lead={introduce()}
          city={city}
          pressed={measure}
          units={units}
        />
      </div>
    </div>
  )
}
