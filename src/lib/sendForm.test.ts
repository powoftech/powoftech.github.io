import { describe, expect, it, vi } from "vite-plus/test"

import { sendForm } from "./sendForm"

const url = "https://example.com/form"
const fields = { message: "Hello", subject: "A postcard", name: "Mai", email: "mai@example.com" }

const answering = (status: number, body: unknown) =>
  vi.fn<typeof fetch>().mockResolvedValue(Response.json(body, { status }))

/** What a form service gets to read. */
const received = (post: ReturnType<typeof answering>) =>
  Object.fromEntries(post.mock.calls[0]![1]!.body as URLSearchParams)

describe("sendForm", () => {
  it("sends every field, and asks for an answer it can read", async () => {
    const post = answering(200, { ok: true })

    await expect(sendForm(url, fields, post)).resolves.toBe("sent")
    expect(post).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[0]![0]).toBe(url)
    expect(post.mock.calls[0]![1]).toMatchObject({
      method: "POST",
      headers: { Accept: "application/json" },
      credentials: "omit",
    })
    expect(received(post)).toEqual(fields)
  })

  it("keeps line breaks, accents, signs and emoji", async () => {
    const message = "Chào Phượng!\n100% sunny & 1+1=2 👩‍🚀"
    const post = answering(200, { ok: true })

    await sendForm(url, { ...fields, message }, post)
    expect(received(post).message).toBe(message)
  })

  it("leaves out half an emoji, and what was left empty", async () => {
    const post = answering(200, { ok: true })

    await sendForm(url, { message: "Hi \uD83D", subject: "A postcard", name: "", email: "" }, post)
    expect(received(post)).toEqual({ message: "Hi ", subject: "A postcard" })
  })

  it("says when it is the address that was refused", async () => {
    const errors = [{ code: "TYPE_EMAIL", field: "email", message: "should be an email" }]

    await expect(sendForm(url, fields, answering(422, { errors }))).resolves.toBe("wrong-address")
  })

  it.each([
    ["another refusal", answering(422, { errors: [{ code: "EMPTY", message: "empty" }] })],
    ["one without a list", answering(403, { error: "Forbidden" })],
    ["an answer that is no JSON", vi.fn().mockResolvedValue(new Response("Oops", { status: 502 }))],
    ["no connection", vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))],
  ])("doesn't claim to have sent it after %s", async (_, post) => {
    await expect(sendForm(url, fields, post)).resolves.toBe("failed")
  })
})
