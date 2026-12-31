import { useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"

import { defaultLocale, messages } from "../../content/messages"
import type { Locale } from "../../content/messages"
import { PreferenceContext } from "./PreferenceContext"
import type { PreferenceContextValue } from "./PreferenceContext"
import { getStoredLocale, getStoredTheme, storageKeys, writePreference } from "./preferenceStorage"
import type { Theme } from "./preferenceStorage"
import { applyTheme } from "./theme"

interface PreferenceProviderProps {
  children: ReactNode
}

export function PreferenceProvider({ children }: PreferenceProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => getStoredLocale())
  const [theme, setThemeState] = useState<Theme>(() => getStoredTheme())

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = messages[locale].meta.title
    document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.setAttribute("content", messages[locale].meta.description)
    writePreference(storageKeys.locale, locale)
  }, [locale])

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    const updateTheme = () => applyTheme(theme, mediaQuery.matches)

    updateTheme()
    writePreference(storageKeys.theme, theme)
    mediaQuery.addEventListener("change", updateTheme)
    return () => mediaQuery.removeEventListener("change", updateTheme)
  }, [theme])

  const value = useMemo<PreferenceContextValue>(
    () => ({
      locale,
      setLocale: setLocaleState,
      messages: messages[locale] ?? messages[defaultLocale],
      theme,
      setTheme: setThemeState,
    }),
    [locale, theme],
  )

  return <PreferenceContext.Provider value={value}>{children}</PreferenceContext.Provider>
}
