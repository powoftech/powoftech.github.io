import { loadJson } from "../../lib/loadJson"
import type { Coordinates } from "./place"

export interface Whereabouts extends Coordinates {
  city: string
  /** Two letters, such as "US". */
  countryCode: string
}

/** Answers less certain than this, in kilometers, are about a country rather than a place. */
const VAGUE = 100

/** About 11 km. The weather hardly changes within that, and nobody needs to know more. */
const roundOff = (degrees: number) => Math.round(degrees * 10) / 10

/** Reads a GeoJS answer. Null when it only knows roughly; throws when it makes no sense. */
export function parseWhereabouts(response: unknown): Whereabouts | null {
  const answer = response as Record<string, unknown>
  const [latitude, longitude, accuracy] = [answer.latitude, answer.longitude, answer.accuracy].map(
    (value) => Number.parseFloat(String(value)),
  ) as [number, number, number]
  if (![latitude, longitude, accuracy].every(Number.isFinite)) {
    throw new TypeError("Unexpected location response")
  }
  if (typeof answer.city !== "string" || !answer.city || accuracy > VAGUE) return null
  return {
    city: answer.city,
    countryCode: String(answer.country_code),
    latitude: roundOff(latitude),
    longitude: roundOff(longitude),
  }
}

/** Guesses where the visitor is from their IP address, which GeoJS sees when it is asked. */
export const locateVisitor = () =>
  loadJson({
    url: "https://get.geojs.io/v1/ip/geo.json",
    lifetime: Infinity,
    parse: parseWhereabouts,
  })
