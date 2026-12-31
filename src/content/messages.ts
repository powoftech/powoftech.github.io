import { en } from "./en"
import type { Messages } from "./en"
import { vi } from "./vi"

export const locales = ["en", "vi"] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = "en"

export const messages: Record<Locale, Messages> = { en, vi }

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && locales.includes(value as Locale)
}

export type { Messages }
