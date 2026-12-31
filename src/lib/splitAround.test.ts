import { describe, expect, it } from "vite-plus/test"

import { readableAddress, splitAround } from "./splitAround"

describe("splitAround", () => {
  it.each([
    ["phuong@powoftech.me", ["phuong@", "powoftech", ".me"]],
    ["linkedin.com/in/powoftech", ["linkedin.com/in/", "powoftech", ""]],
    ["powoftech.example/powoftech", ["powoftech.example/", "powoftech", ""]],
    ["example.com/someone-else", ["example.com/someone-else", "", ""]],
  ])("splits %s", (address, parts) => {
    const { before, word, after } = splitAround(address, "powoftech")
    expect([before, word, after]).toEqual(parts)
  })
})

describe("readableAddress", () => {
  it.each([
    ["https://github.com/powoftech", "github.com/powoftech"],
    ["mailto:phuong@powoftech.me", "phuong@powoftech.me"],
  ])("shortens %s", (url, address) => {
    expect(readableAddress(url)).toBe(address)
  })
})
