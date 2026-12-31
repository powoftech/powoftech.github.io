import { describe, expect, it } from "vite-plus/test"

import { mailto } from "./mailto"

const read = (link: string) => {
  const url = new URL(link)
  return {
    to: url.pathname,
    // A "+" is a plus in a mail link, not a space, so it must never be used for one.
    raw: url.search,
    subject: url.searchParams.get("subject"),
    body: url.searchParams.get("body"),
  }
}

describe("mailto", () => {
  it.each([
    "Hello",
    "Chào Phượng, trời hôm nay đẹp quá!",
    "100% you & me? #1 = 1+1",
    "👩‍🚀 from space",
    "",
  ])("carries %j", (body) => {
    const mail = read(mailto("me@example.com", { subject: "A & B", body }))
    expect(mail).toMatchObject({ to: "me@example.com", subject: "A & B", body })
    expect(mail.raw).not.toMatch(/[+\s#]/)
  })

  it("keeps line breaks", () => {
    const { body } = read(mailto("me@example.com", { subject: "", body: "One\nTwo\r\n\nFour" }))
    expect(body).toBe("One\r\nTwo\r\n\r\nFour")
  })

  it("drops half an emoji instead of failing", () => {
    const { body } = read(mailto("me@example.com", { subject: "", body: "Hi \uD83D" }))
    expect(body).toBe("Hi ")
  })
})
