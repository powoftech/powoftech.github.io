import { createContext, useContext } from "react"

import { defaultLocale, messages } from "../../content/messages"
import type { Locale, Messages } from "../../content/messages"
import type { Theme } from "./preferenceStorage"

export interface PreferenceContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  messages: Messages
  theme: Theme
  setTheme: (theme: Theme) => void
}

export const PreferenceContext = createContext<PreferenceContextValue>({
  locale: defaultLocale,
  setLocale: () => undefined,
  messages: messages.en,
  theme: "auto",
  setTheme: () => undefined,
})

export function usePreferences(): PreferenceContextValue {
  return useContext(PreferenceContext)
}
