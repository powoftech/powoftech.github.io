import { formatMeasure, measures } from "./measures"
import type { MeasureName, Units } from "./measures"
import { formatClock, formatHour } from "./time"
import type { Conditions, DayWeather } from "./weather"

const inWords = (time: string, conditions: Conditions | undefined) =>
  conditions ? `${time}, ${conditions.description}` : time

/** Such as "2:05 PM, partly cloudy". Only the time while the weather is unknown. */
export const describeNow = (minutes: number, weather: DayWeather | null) =>
  inWords(formatClock(minutes), weather?.current)

/** Such as "2 PM, partly cloudy". */
export const describeHour = (hour: number, { hourly }: DayWeather) =>
  inWords(formatHour(hour), hourly[hour])

interface CityWeather {
  city: string
  weather: DayWeather
}

/**
 * What the lines in the sky show, for people who can't see them. Such as "Temperature today: 26° to
 * 34° in Ho Chi Minh City, −1° to 7° in New York", or one hour of it.
 */
export function describeLines(
  name: MeasureName,
  hour: number | null,
  cities: readonly CityWeather[],
  units: Units,
): string {
  const { value, spokenLabel } = measures[name]
  const format = (amount: number) => formatMeasure(name, amount, units)

  const parts = cities.map(({ city, weather }) => {
    if (hour !== null) return `${format(value(weather.hourly[hour]!))} in ${city}`
    const values = weather.hourly.map(value)
    const [lowest, highest] = [format(Math.min(...values)), format(Math.max(...values))]
    return `${lowest === highest ? lowest : `${lowest} to ${highest}`} in ${city}`
  })
  const time = hour === null ? "today" : `at ${formatHour(hour)}`
  return `${spokenLabel(cities[0]!.weather.current)} ${time}: ${parts.join(", ")}`
}
