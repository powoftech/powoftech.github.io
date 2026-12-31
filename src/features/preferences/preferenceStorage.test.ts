import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { isLocale } from "../../content/messages"
import {
  getStoredLocale,
  getStoredTheme,
  isTheme,
  readPreference,
  resolveTheme,
  storageKeys,
  writePreference,
} from "./preferenceStorage"

function mockStorage(initial: Record<string, string> = {}, throws = false) {
  const values = new Map(Object.entries(initial))
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => {
        if (throws) throw new Error("Storage blocked")
        return values.get(key) ?? null
      },
      setItem: (key: string, value: string) => {
        if (throws) throw new Error("Storage blocked")
        values.set(key, value)
      },
    },
  })
  return values
}

afterEach(() => vi.unstubAllGlobals())

describe("locale preferences", () => {
  it("defaults to English and accepts only supported locales", () => {
    mockStorage()
    expect(getStoredLocale()).toBe("en")
    expect(isLocale("vi")).toBe(true)
    expect(isLocale("fr")).toBe(false)
  })

  it("restores Vietnamese and rejects invalid stored values", () => {
    mockStorage({ [storageKeys.locale]: "vi", [storageKeys.theme]: "sepia" })
    expect(getStoredLocale()).toBe("vi")
    expect(getStoredTheme()).toBe("auto")
  })
})

describe("theme preferences", () => {
  it("validates themes and resolves auto against the system", () => {
    expect(isTheme("dark")).toBe(true)
    expect(isTheme("blue")).toBe(false)
    expect(resolveTheme("auto", true)).toBe("dark")
    expect(resolveTheme("auto", false)).toBe("light")
    expect(resolveTheme("dark", false)).toBe("dark")
    expect(resolveTheme("light", true)).toBe("light")
  })

  it("uses safe fallbacks when storage is blocked", () => {
    mockStorage({}, true)
    expect(readPreference("locale", "en", isLocale)).toBe("en")
    expect(() => writePreference("locale", "vi")).not.toThrow()
  })

  it("persists a valid preference", () => {
    const values = mockStorage()
    writePreference(storageKeys.theme, "dark")
    expect(values.get(storageKeys.theme)).toBe("dark")
    expect(getStoredTheme()).toBe("dark")
  })
})
