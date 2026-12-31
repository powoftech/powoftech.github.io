import type { CSSProperties, Ref } from "react"

import { copy } from "../../content/copy"
import { describeHour, describeNow } from "../../features/sky/describe"
import { formatMeasure, measures } from "../../features/sky/measures"
import type { Units } from "../../features/sky/measures"
import { formatHour } from "../../features/sky/time"
import type { Exploring, Side } from "../../features/sky/useExploring"
import type { Sky } from "../../features/sky/useSkies"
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
  detail: string
  /** Whether there is another side. */
  shared: boolean
  /** Whether the numbers may be shown yet. */
  complete: boolean
  units: Units
  exploring: Exploring
  /** Both ends of the scale for the line, shared with the other side. */
  scale: readonly [bottom: number, top: number] | null
  variables?: CSSProperties
  headingRef?: Ref<HTMLHeadingElement>
}

/** One side of the sky, in front of the clouds: the sun, the name, and the weather in words. */
export function SkyPane(props: SkyPaneProps) {
  const {
    side,
    city,
    sky,
    detail,
    shared,
    complete,
    units,
    exploring,
    scale,
    variables,
    headingRef,
  } = props
  const { measure, hour, toggle, stepHour } = exploring
  const weather = sky?.weather ?? null
  const currentHour = sky ? Math.floor(sky.minutes / 60) : 0
  const shown = weather && (hour === null ? weather.current : weather.hourly[hour]!)

  function describe() {
    if (!sky) return detail
    return hour !== null && weather
      ? describeHour(hour, weather)
      : describeNow(sky.minutes, weather)
  }

  function drawLine() {
    if (!measure || !weather || !shown || !scale) return null
    const [bottom, top] = scale
    const { value } = measures[measure]
    const time = hour === null ? copy.sky.now : `at ${formatHour(hour)}`
    return (
      <DayLine
        heights={weather.hourly.map((each) => (value(each) - bottom) / (top - bottom))}
        hour={hour ?? currentHour}
        key={measure}
        label={`${formatMeasure(measure, value(shown), units)} ${time}`}
      />
    )
  }

  return (
    <div className="sky-pane" data-acting={measure ?? undefined} data-side={side} style={variables}>
      <div className="sky-pane__sky">
        <Sun />
        <SunlitName headingRef={headingRef} />
        {drawLine()}
      </div>
      <div className="sky-pane__words">
        {/* Sharing the screen leaves less room. A new element never counts as a shift in layout. */}
        <PlaceWeather
          key={shared ? "half" : "whole"}
          conditions={complete ? shown : null}
          detail={describe()}
          onKeyDown={(event) => stepHour(event, currentHour)}
          onPress={toggle}
          lead={copy.sky[side]}
          city={city}
          pressed={measure}
          units={units}
        />
      </div>
    </div>
  )
}
