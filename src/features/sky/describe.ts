import { profile } from "../../content/profile"
import { formatClock } from "./time"
import type { Conditions } from "./weather"

export interface Moment {
  minutes: number
  /** Where the moment sits relative to now. */
  tense: "now" | "past" | "future"
  sunrise: number
  sunset: number
  conditions: Conditions
}

/** How close, in minutes, a scrubbed time has to be to name the sunrise or sunset. */
const NEARBY = 6

const { city } = profile.location

/** The sentence under the name. */
export function describeMoment(moment: Moment): string {
  const { minutes, tense, sunrise, sunset, conditions } = moment
  const { description } = conditions

  if (tense === "now") {
    return `It’s ${formatClock(minutes)}${description ? ` and ${description}` : ""} in ${city}.`
  }

  const past = tense === "past"
  if (Math.abs(minutes - sunrise) < NEARBY) {
    return `The sun ${past ? "rose" : "rises"} at ${formatClock(sunrise)} in ${city}.`
  }
  if (Math.abs(minutes - sunset) < NEARBY) {
    return `The sun ${past ? "set" : "sets"} at ${formatClock(sunset)} in ${city}.`
  }
  if (!description) return `${formatClock(minutes)} in ${city}.`
  return `At ${formatClock(minutes)} it ${past ? "was" : "should be"} ${description} in ${city}.`
}

/** The slider's spoken value, such as "2:05 PM, raining". */
export function describeSliderValue({ minutes, conditions }: Moment): string {
  return [formatClock(minutes), conditions.description].filter(Boolean).join(", ")
}
