import { IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react"
import type { ReactNode } from "react"

import { locales } from "../../content/messages"
import { usePreferences } from "../../features/preferences/PreferenceContext"
import { themes } from "../../features/preferences/preferenceStorage"
import type { Theme } from "../../features/preferences/preferenceStorage"
import { PreferenceControl } from "./PreferenceControl"

const themeIcons = {
  auto: <IconDeviceDesktop aria-hidden="true" size={14} stroke={1.6} />,
  light: <IconSun aria-hidden="true" size={14} stroke={1.6} />,
  dark: <IconMoon aria-hidden="true" size={14} stroke={1.6} />,
} satisfies Record<Theme, ReactNode>

export function SitePreferences() {
  const { locale, messages, setLocale, theme, setTheme } = usePreferences()

  return (
    <div aria-label={messages.a11y.preferences} className="site-preferences" role="group">
      <PreferenceControl
        id="language-label"
        label={messages.a11y.language}
        onChange={setLocale}
        options={locales.map((language) => ({
          value: language,
          label: messages.languages[language],
          title: messages.languages[language],
        }))}
        value={locale}
      />
      <span aria-hidden="true" className="site-preferences__divider" />
      <PreferenceControl
        id="theme-label"
        label={messages.a11y.theme}
        onChange={setTheme}
        options={themes.map((themeOption) => ({
          value: themeOption,
          label: messages.themes[themeOption],
          icon: themeIcons[themeOption],
        }))}
        value={theme}
      />
    </div>
  )
}
