import { formatMeasure, measures, valuesOf } from "./measures"
import type { MeasureName, Units } from "./measures"
import type { Place } from "./place"
import { formatClock, formatHour, minutesIntoDay, startOfDay } from "./time"
import { dayFrom, hourAt } from "./weather"
import type { Conditions, Forecast } from "./weather"

/** The number that is being looked at, if any. */
export interface Focus {
  measure: MeasureName | null
  units: Units
}

/** What the number in focus means, such as "high UV". Otherwise the weather. */
function describe(conditions: Conditions, { measure, units }: Focus): string {
  const { value, meaning } = measures[measure ?? "temperature"]
  const amount = value(conditions, units)
  return meaning && amount !== null ? meaning(amount, units) : conditions.description
}

/** The time of day in a place, such as "2 PM" or "7:30 PM". */
export const hourIn = (place: Place, moment: number) => formatHour(minutesIntoDay(moment, place))

/** A place and its weather, if that is known. */
interface Somewhere {
  place: Place
  weather: Forecast | null
}

/** Such as "2:05 PM, partly cloudy". Only the time while the weather is unknown. */
export function describeNow({ place, weather }: Somewhere, now: number, focus: Focus): string {
  const time = formatClock(minutesIntoDay(now, place))
  return weather ? `${time}, ${describe(weather.current, focus)}` : time
}

/** The same for a chosen hour, such as "2 PM, partly cloudy". */
export function describeHour({ place, weather }: Somewhere, moment: number, focus: Focus): string {
  const time = hourIn(place, moment)
  return weather ? `${time}, ${describe(hourAt(weather, moment), focus)}` : time
}

/**
 * What the lines in the sky show, for people who can't see them. Such as "Temperature today: 26° to
 * 34° in Ho Chi Minh City, −1° to 7° in New York", or one moment of it: "Temperature: 30° at 9 PM in
 * Ho Chi Minh City, 3° at 9 AM in New York". A city without a line is left out.
 */
export function describeLines(
  name: MeasureName,
  { now, chosen }: { now: number; chosen: number | null },
  places: readonly Somewhere[],
  units: Units,
): string {
  const format = (amount: number) => formatMeasure(name, amount, units)

  const parts = places.flatMap(({ place, weather }) => {
    if (!weather) return []
    const values = valuesOf(name, dayFrom(weather, startOfDay(chosen ?? now, place)), units)
    if (values.length === 0) return []
    if (chosen !== null) {
      const amount = values[Math.floor(minutesIntoDay(chosen, place) / 60)]!
      return [`${format(amount)} at ${hourIn(place, chosen)} in ${place.city}`]
    }
    const [lowest, highest] = [format(Math.min(...values)), format(Math.max(...values))]
    return [`${lowest === highest ? lowest : `${lowest} to ${highest}`} in ${place.city}`]
  })
  const known = places.find(({ weather }) => weather)?.weather
  if (!known || parts.length === 0) return ""
  const label = measures[name].spokenLabel(known.current)
  return `${label}${chosen === null ? " today" : ""}: ${parts.join(", ")}`
}
