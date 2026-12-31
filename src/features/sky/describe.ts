import { profile } from "../../content/profile"
import type { SunTimes } from "./astronomy"
import { formatClock } from "./time"
import { visitorMinutes } from "./visitor"
import type { Conditions } from "./weather"

export interface Moment extends SunTimes {
  minutes: number
  /** Where the moment sits relative to now. */
  tense: "now" | "past" | "future"
  conditions: Conditions
  /** Minutes that the city's clock is ahead of the visitor's. */
  ahead: number
}

/** How close, in minutes, a scrubbed time has to be to name the sunrise or sunset. */
const NEARBY = 6

const { city } = profile.location

const count = (amount: number, unit: string) =>
  amount === 0 ? [] : [`${amount} ${unit}${amount === 1 ? "" : "s"}`]

/** Such as "6 hours ahead of you". Empty when both clocks show the same. */
export function describeDifference(ahead: number): string {
  if (ahead === 0) return ""
  const distance = Math.abs(ahead)
  return [
    ...count(Math.floor(distance / 60), "hour"),
    ...count(distance % 60, "minute"),
    ahead > 0 ? "ahead of you" : "behind you",
  ].join(" ")
}

/** The sentence under the name. */
export function describeMoment(moment: Moment): string {
  const { minutes, tense, sunrise, sunset, conditions, ahead } = moment
  const { description } = conditions

  if (tense === "now") {
    const weather = description ? ` and ${description}` : ""
    const difference = ahead === 0 ? "" : `, ${describeDifference(ahead)}`
    return `It’s ${formatClock(minutes)}${weather} in ${city}${difference}.`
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

/** The slider's spoken value, such as "2:05 PM, raining, 8:05 AM for you". */
export function describeSliderValue({ minutes, conditions, ahead }: Moment): string {
  const theirs = ahead === 0 ? "" : `${formatClock(visitorMinutes(minutes, ahead))} for you`
  return [formatClock(minutes), conditions.description, theirs].filter(Boolean).join(", ")
}
