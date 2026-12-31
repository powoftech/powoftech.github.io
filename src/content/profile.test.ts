import { describe, expect, it } from "vite-plus/test"

import { profile, socialLinks } from "./profile"

describe("profile destinations", () => {
  it("has a real email call to action", () => {
    expect(profile.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  })

  it("has unique, secure external destinations", () => {
    const ids = socialLinks.map((link) => link.id)
    expect(new Set(ids).size).toBe(socialLinks.length)
    for (const link of socialLinks) {
      const url = new URL(link.url)
      expect(url.protocol).toBe("https:")
      expect(url.hostname).not.toBe("powoftech.github.io")
    }
  })
})
