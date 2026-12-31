import { describe, expect, it } from "vite-plus/test"

import { en } from "./en"
import { messages } from "./messages"
import { vi } from "./vi"

function paths(value: object, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof child === "string" ? [path] : paths(child, path)
  })
}

describe("localized content", () => {
  it("has identical English and Vietnamese message keys", () => {
    expect(paths(vi)).toEqual(paths(en))
  })

  it("provides a complete message set for every supported language", () => {
    for (const locale of ["en", "vi"] as const) {
      const values = paths(messages[locale]).map((path) => {
        const [section, key] = path.split(".") as [keyof typeof en, string]
        const sectionMessages = messages[locale][section] as Record<string, string>
        return sectionMessages[key]
      })
      expect(values.every((value) => typeof value === "string" && value.trim().length > 0)).toBe(
        true,
      )
    }
  })
})
