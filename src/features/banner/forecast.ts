import { profile } from "../../content/profile"
import { loadWeather, rangeOf, weatherAt } from "../sky/weather"
import type { Conditions, Forecast } from "../sky/weather"

/**
 * The weather service allows so many requests a day from one address, and the computers that draw the
 * banner share theirs with strangers. So the last forecast is kept: it reaches until tomorrow.
 */
export interface KeptForecast {
  askedAt: number
  forecast: Forecast
}

/** A new forecast, or the kept one if the service has none for us. */
export async function renewForecast(
  kept: KeptForecast | null,
  now: number,
): Promise<KeptForecast | null> {
  const forecast = await loadWeather(profile.location, now)
  return forecast ? { askedAt: now, forecast } : kept
}

/** The weather at a moment. Null if nothing is known about it. */
export function conditionsAt(kept: KeptForecast | null, moment: number): Conditions | null {
  if (!kept) return null
  const [first, last] = rangeOf([kept.forecast])
  return moment < first || moment > last ? null : weatherAt(kept.forecast, moment, kept.askedAt)
}
