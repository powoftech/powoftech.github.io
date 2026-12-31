import { describe, expect, it } from "vite-plus/test"

import { profile, socialLinks } from "./profile"

describe("profile destinations", () => {
  it("has a real email call to action", () => {
    expect(profile.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  })

  it("has unique, secure external destinations", () => {
    const names = socialLinks.map((link) => link.name)
    expect(new Set(names).size).toBe(socialLinks.length)
    for (const link of socialLinks) {
      const url = new URL(link.url)
      expect(url.protocol).toBe("https:")
      expect(url.hostname).not.toBe("powoftech.github.io")
    }
  })

  it("has the username in every address, which is what lines them up", () => {
    for (const address of [profile.email, ...socialLinks.map((link) => link.url)]) {
      expect(address).toContain(profile.username)
    }
  })
})
