import { defaultLocale, isLocale } from "../../content/messages"
import type { Locale } from "../../content/messages"

export const themes = ["auto", "light", "dark"] as const
export type Theme = (typeof themes)[number]
export type ResolvedTheme = Exclude<Theme, "auto">

export const storageKeys = {
  locale: "powoftech:locale",
  theme: "powoftech:theme",
} as const

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && themes.includes(value as Theme)
}

export function readPreference<T extends string>(
  key: string,
  fallback: T,
  validate: (value: unknown) => value is T,
): T {
  try {
    const value = window.localStorage.getItem(key)
    return value !== null && validate(value) ? value : fallback
  } catch {
    return fallback
  }
}

export function getStoredLocale(): Locale {
  return readPreference(storageKeys.locale, defaultLocale, isLocale)
}

export function getStoredTheme(): Theme {
  return readPreference(storageKeys.theme, "auto", isTheme)
}

export function writePreference(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Preferences still work for this session when storage is unavailable.
  }
}

export function resolveTheme(theme: Theme, systemPrefersDark: boolean): ResolvedTheme {
  return theme === "auto" ? (systemPrefersDark ? "dark" : "light") : theme
}
