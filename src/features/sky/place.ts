export interface Coordinates {
  latitude: number
  longitude: number
}

/** Somewhere to stand and look up at the sky. */
export interface Place extends Coordinates {
  city: string
  utcOffsetMinutes: number
}

const EARTH_RADIUS = 6371
const RADIANS = Math.PI / 180

/** Kilometers between two places, over the curve of the earth. */
export function distanceBetween(from: Coordinates, to: Coordinates): number {
  const halfway = (first: number, second: number) => Math.sin(((second - first) * RADIANS) / 2) ** 2
  const chord =
    halfway(from.latitude, to.latitude) +
    Math.cos(from.latitude * RADIANS) *
      Math.cos(to.latitude * RADIANS) *
      halfway(from.longitude, to.longitude)
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(chord)))
}
