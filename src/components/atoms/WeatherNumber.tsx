import { copy } from "../../content/copy"
import { measures } from "../../features/sky/measures"
import type { MeasureName, Units } from "../../features/sky/measures"
import type { Conditions } from "../../features/sky/weather"
import { GlassButton } from "./GlassButton"
import { Icon } from "./Icon"

import "./WeatherNumber.css"

interface WeatherNumberProps {
  name: MeasureName
  conditions: Conditions
  units: Units
  /** Whether the sky is acting this number out. */
  pressed: boolean
  onPress: () => void
}

/** One number of the weather. Touching it makes the sky act it out. */
export function WeatherNumber({ name, conditions, units, pressed, onPress }: WeatherNumberProps) {
  const { value, label, format } = measures[name]
  const amount = value(conditions, units)
  const [digits, unit] = amount === null ? [copy.sky.unknown, ""] : format(amount, units)
  return (
    <GlassButton
      aria-pressed={pressed}
      className="weather-number"
      disabled={amount === null}
      onClick={onPress}
    >
      <Icon name={name === "rain" && conditions.snow ? "snow" : name} size={14} />
      <span className="weather-number__value">
        {digits}
        <span className="weather-number__unit">{unit}</span>
      </span>{" "}
      <span className="weather-number__label">{label(conditions)}</span>
    </GlassButton>
  )
}
