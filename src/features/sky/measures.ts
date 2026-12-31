import type { Conditions } from "./weather"

export interface Units {
  fahrenheit: boolean
  miles: boolean
}

const fahrenheitCountries = "US PR GU VI AS MP UM BS BZ KY PW FM MH LR".split(" ")

/** What people are used to in a country. Metric if it isn't known. */
export function unitsFor(countryCode?: string): Units {
  const fahrenheit = fahrenheitCountries.includes(countryCode ?? "")
  return { fahrenheit, miles: fahrenheit || countryCode === "GB" }
}

export const measureNames = ["temperature", "rain", "wind", "humidity"] as const
export type MeasureName = (typeof measureNames)[number]

interface Measure {
  value: (conditions: Conditions) => number
  /** Under the number. */
  label: (conditions: Conditions) => string
  /** The same, when it stands alone. */
  spokenLabel: (conditions: Conditions) => string
  /** A rounded amount and its unit. */
  format: (value: number, units: Units) => readonly [amount: string, unit: string]
  /** Both ends of the scale for a day's line, given its lowest and highest value. */
  scale: (lowest: number, highest: number) => readonly [bottom: number, top: number]
}

/** The least that the temperature line spans, so that a steady day doesn't look dramatic. */
const TEMPERATURE_SPAN = 12
/** The least wind at the top of the scale, for the same reason. */
const FRESH_WIND = 20

const whole = (value: number) => String(Math.round(value) || 0).replace("-", "−")
const percent = (value: number) => [whole(value), "%"] as const

export const measures: Record<MeasureName, Measure> = {
  temperature: {
    value: ({ temperature }) => temperature,
    label: () => "Temperature",
    spokenLabel: () => "Temperature",
    format: (celsius, { fahrenheit }) => [whole(fahrenheit ? celsius * 1.8 + 32 : celsius), "°"],
    scale(lowest, highest) {
      const spare = Math.max(0, TEMPERATURE_SPAN - (highest - lowest)) / 2
      return [lowest - spare, highest + spare]
    },
  },
  rain: {
    value: ({ chance }) => chance,
    label: ({ snow }) => (snow ? "Snow" : "Rain"),
    spokenLabel: ({ snow }) => (snow ? "Chance of snow" : "Chance of rain"),
    format: percent,
    scale: () => [0, 100],
  },
  wind: {
    value: ({ wind }) => wind,
    label: () => "Wind",
    spokenLabel: () => "Wind",
    format: (kilometers, { miles }) => [
      whole(miles ? kilometers / 1.609 : kilometers),
      miles ? " mph" : " km/h",
    ],
    scale: (_, highest) => [0, Math.max(FRESH_WIND, highest)],
  },
  humidity: {
    value: ({ humidity }) => humidity,
    label: () => "Humidity",
    spokenLabel: () => "Humidity",
    format: percent,
    scale: () => [0, 100],
  },
}

/** A measure in words, such as "33°" or "6 km/h". */
export const formatMeasure = (name: MeasureName, value: number, units: Units) =>
  measures[name].format(value, units).join("")

/** One scale for several days, so that their lines can be compared. */
export function sharedScale(name: MeasureName, days: readonly (readonly Conditions[])[]) {
  const values = days.flat().map(measures[name].value)
  return measures[name].scale(Math.min(...values), Math.max(...values))
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** What the letters fill up to like a thermometer, from the coldest to the hottest, in Celsius. */
const COLDEST = -20
const HOTTEST = 45
/** Wind, in kilometers an hour, that bends the letters as far as they go. */
const GALE = 45
/** Air drier than this, in percent, has no mist at all. */
const DRY = 30

/** How far a sky and its letters go in acting out the weather. All zero at rest, except `level`. */
export interface Effects {
  /** How much of the letters is filled in, from the bottom up. */
  level: number
  /** How thickly rain or snow falls instead of what is really falling. Null for no change. */
  falling: number | null
  /** How far the letters lean: from -1 for left to 1 for right. */
  lean: number
  mist: number
}

export const atRest: Effects = { level: 1, falling: null, lean: 0, mist: 0 }

/**
 * The wind as seen while looking south: from -1 for a gale to the left to 1 for one to the right.
 * An east wind comes from the left. Even a breeze should show, so this grows fast at first.
 */
export function windStrength({ wind, windFrom }: Conditions): number {
  const direction = Math.sin((windFrom * Math.PI) / 180) < 0 ? -1 : 1
  return direction * Math.sqrt(clamp01(wind / GALE))
}

export function effectsOf(name: MeasureName | null, conditions: Conditions): Effects {
  const { temperature, chance, humidity } = conditions
  switch (name) {
    case null:
      return atRest
    case "temperature":
      return { ...atRest, level: clamp01((temperature - COLDEST) / (HOTTEST - COLDEST)) }
    case "rain":
      return { ...atRest, falling: clamp01(chance / 100) }
    case "wind":
      return { ...atRest, lean: windStrength(conditions) }
    case "humidity":
      return { ...atRest, mist: clamp01((humidity - DRY) / (100 - DRY)) }
  }
}
