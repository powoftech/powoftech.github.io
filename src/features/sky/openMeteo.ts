import { HOUR, MINUTE } from "./time"

/** What the weather and the air quality from Open-Meteo have in common. */

/** Yesterday, today and tomorrow, because at the same moment it can be another day elsewhere. */
export const HOURS = 72

export const days = { timezone: "auto", past_days: "1", forecast_days: "2" } as const

/** When the first of the hours in a response begins. Throws if it isn't there. */
export function startOfHours(response: unknown): number {
  const { hourly, utc_offset_seconds } = response as {
    hourly: { time: string[] }
    utc_offset_seconds: number
  }
  const start = Date.parse(`${hourly.time[0]}Z`) - (utc_offset_seconds / 60) * MINUTE
  if (Number.isNaN(start)) throw new TypeError("Unexpected time in Open-Meteo response")
  return start
}

/** Which of the hours after `start` a moment falls into. */
export const hoursSince = (start: number, moment: number) => Math.floor((moment - start) / HOUR)
