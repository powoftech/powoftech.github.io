import { resolveTheme, storageKeys } from "./preferenceStorage"
import type { Theme } from "./preferenceStorage"

export function applyTheme(
  theme: Theme,
  systemPrefersDark: boolean = window.matchMedia("(prefers-color-scheme: dark)").matches,
): void {
  const resolvedTheme = resolveTheme(theme, systemPrefersDark)
  const root = document.documentElement
  root.dataset.themePreference = theme
  root.dataset.theme = resolvedTheme
  root.style.colorScheme = resolvedTheme

  const themeColor = resolvedTheme === "dark" ? "#000000" : "#f5f5f7"
  document
    .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute("content", themeColor)
}

export function readThemeBeforePaint(): void {
  let theme: Theme = "auto"
  try {
    const savedTheme = localStorage.getItem(storageKeys.theme)
    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "auto") {
      theme = savedTheme
    }
  } catch {
    // System colors provide a safe fallback when storage is unavailable.
  }

  applyTheme(theme)
}
