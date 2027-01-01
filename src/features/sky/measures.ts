import type { Conditions } from "./weather"

export interface Units {
  fahrenheit: boolean
  miles: boolean
  /** Whether air quality is on the European scale rather than the American one. */
  europeanAir: boolean
}

const fahrenheitCountries = "US PR GU VI AS MP UM BS BZ KY PW FM MH LR".split(" ")
const europeanCountries =
  "AD AL AT BA BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK".split(
    " ",
  )

/** What people are used to in a country. Metric if it isn't known. */
export function unitsFor(countryCode = ""): Units {
  const fahrenheit = fahrenheitCountries.includes(countryCode)
  return {
    fahrenheit,
    miles: fahrenheit || countryCode === "GB",
    europeanAir: europeanCountries.includes(countryCode),
  }
}

export const measureNames = ["temperature", "rain", "wind", "humidity", "air", "uv"] as const
export type MeasureName = (typeof measureNames)[number]

/** The ones on the page, in this order. The layout is made for four. */
export const shownMeasures: readonly MeasureName[] = ["temperature", "rain", "air", "uv"]

interface Measure {
  /** Null while it is unknown. */
  value: (conditions: Conditions, units: Units) => number | null
  /** Under the number. */
  label: (conditions: Conditions) => string
  /** The same, when it stands alone. */
  spokenLabel: (conditions: Conditions) => string
  /** A rounded amount and its unit. */
  format: (value: number, units: Units) => readonly [amount: string, unit: string]
  /** What the number means, such as "high UV", for those that say little by themselves. */
  meaning?: (value: number, units: Units) => string
  /** Both ends of the scale for a day's line, given its lowest and highest value. */
  scale: (lowest: number, highest: number) => readonly [bottom: number, top: number]
}

/** The least that the temperature line spans, so that a steady day doesn't look dramatic. */
const TEMPERATURE_SPAN = 12
/** The least wind, pollution and UV at the top of the scale, for the same reason. */
const FRESH_WIND = 20
const BAD_AIR = 100
const STRONG_UV = 8

/** What values up to and including each limit are called. Anything above the last one is `beyond`. */
const namer =
  (names: readonly (readonly [limit: number, name: string])[], beyond: string) => (value: number) =>
    names.find(([limit]) => Math.round(value) <= limit)?.[1] ?? beyond

const americanAir = namer(
  [
    [50, "good air"],
    [100, "moderate air"],
    [150, "air unhealthy for some"],
    [200, "unhealthy air"],
    [300, "very unhealthy air"],
  ],
  "hazardous air",
)
const europeanAir = namer(
  [
    [20, "good air"],
    [40, "fair air"],
    [60, "moderate air"],
    [80, "poor air"],
    [100, "very poor air"],
  ],
  "extremely poor air",
)
const uvStrength = namer(
  [
    [2, "low UV"],
    [5, "moderate UV"],
    [7, "high UV"],
    [10, "very high UV"],
  ],
  "extreme UV",
)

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
  air: {
    value: ({ air }, units) => air && air[units.europeanAir ? "european" : "us"],
    label: () => "Air quality",
    spokenLabel: () => "Air quality index",
    format: (index) => [whole(index), ""],
    meaning: (index, units) => (units.europeanAir ? europeanAir : americanAir)(index),
    scale: (_, highest) => [0, Math.max(BAD_AIR, highest)],
  },
  uv: {
    value: ({ uv }) => uv,
    label: () => "UV index",
    spokenLabel: () => "UV index",
    format: (index) => [whole(index), ""],
    meaning: uvStrength,
    scale: (_, highest) => [0, Math.max(STRONG_UV, highest)],
  },
}

/** A measure in words, such as "33°" or "6 km/h". */
export const formatMeasure = (name: MeasureName, value: number, units: Units) =>
  measures[name].format(value, units).join("")

/** The values of a measure over a day. Empty unless every hour is known. */
export function valuesOf(
  name: MeasureName,
  hours: readonly Conditions[],
  units: Units,
): readonly number[] {
  const values = hours.map((hour) => measures[name].value(hour, units))
  const known = values.filter((value) => value !== null)
  return known.length === values.length ? known : []
}

/**
 * One scale for all of these hours, so that the lines of several places and days can be compared.
 * Null if nothing is known about them.
 */
export function sharedScale(name: MeasureName, hours: readonly Conditions[], units: Units) {
  const values = hours
    .map((hour) => measures[name].value(hour, units))
    .filter((value) => value !== null)
  return values.length > 0 ? measures[name].scale(Math.min(...values), Math.max(...values)) : null
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** What the letters fill up to like a thermometer, from the coldest to the hottest, in Celsius. */
const COLDEST = -20
const HOTTEST = 45
/** Wind, in kilometers an hour, that bends the letters as far as they go. */
const GALE = 45
/** Air drier than this, in percent, has no mist at all. */
const DRY = 30
/** Air this polluted, on the American scale, has as much dust in it as the sky can show. */
const HAZARDOUS = 300
/** More rings than this would fill the sky. */
const MOST_RINGS = 16

/** How far a sky and its letters go in acting out the weather. All zero at rest, except `level`. */
export interface Effects {
  /** How much of the letters is filled in, from the bottom up. */
  level: number
  /** How thickly rain or snow falls instead of what is really falling. Null for no change. */
  falling: number | null
  /** How far the letters lean: from -1 for left to 1 for right. */
  lean: number
  mist: number
  dust: number
  /** How many rings of light there are around the sun. */
  rings: number
}

export const atRest: Effects = { level: 1, falling: null, lean: 0, mist: 0, dust: 0, rings: 0 }

/**
 * The wind as seen while looking south: from -1 for a gale to the left to 1 for one to the right.
 * An east wind comes from the left. Even a breeze should show, so this grows fast at first.
 */
export function windStrength({ wind, windFrom }: Conditions): number {
  const direction = Math.sin((windFrom * Math.PI) / 180) < 0 ? -1 : 1
  return direction * Math.sqrt(clamp01(wind / GALE))
}

export function effectsOf(name: MeasureName | null, conditions: Conditions): Effects {
  const { temperature, chance, humidity, air, uv } = conditions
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
    // By one scale for everyone, so that the same air always looks the same.
    case "air":
      return { ...atRest, dust: clamp01((air?.us ?? 0) / HAZARDOUS) }
    // As many as the number says, so that they can be counted.
    case "uv":
      return { ...atRest, rings: Math.min(MOST_RINGS, Math.round(uv ?? 0)) }
  }
}
