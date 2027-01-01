import type { KeyboardEvent } from "react"

import { shownMeasures } from "../../features/sky/measures"
import type { MeasureName, Units } from "../../features/sky/measures"
import type { Conditions } from "../../features/sky/weather"
import { WeatherNumber } from "../atoms/WeatherNumber"

import "./PlaceWeather.css"

interface PlaceWeatherProps {
  /** Such as "I’m in". */
  lead: string
  city: string
  /** Such as "2:05 PM, partly cloudy". */
  detail: string
  /** Null while the numbers are unknown, or can't be shown yet. */
  conditions: Conditions | null
  units: Units
  pressed: MeasureName | null
  onPress: (name: MeasureName) => void
  onKeyDown: (event: KeyboardEvent) => void
}

/** Where someone is, and the time and weather there. */
export function PlaceWeather(props: PlaceWeatherProps) {
  const { lead, city, detail, conditions, units, pressed, onPress, onKeyDown } = props
  return (
    <div aria-label={`${lead} ${city}`} className="place-weather" role="group">
      <p className="place-weather__place">
        <span className="place-weather__lead">{lead}</span> {city}
      </p>
      <p className="place-weather__detail">{detail}</p>
      {conditions && (
        <div className="place-weather__numbers" onKeyDown={onKeyDown}>
          {shownMeasures.map((name) => (
            <div className="place-weather__cell" key={name}>
              <WeatherNumber
                conditions={conditions}
                name={name}
                onPress={() => onPress(name)}
                pressed={name === pressed}
                units={units}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
