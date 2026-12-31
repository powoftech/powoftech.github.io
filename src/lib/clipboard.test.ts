import { describe, expect, it, vi } from "vite-plus/test"

import { copyText } from "./clipboard"

describe("copyText", () => {
  it("copies text with the available clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)

    await expect(copyText("phuong@powoftech.me", { writeText })).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith("phuong@powoftech.me")
  })

  it("reports when clipboard access is unavailable", async () => {
    await expect(copyText("phuong@powoftech.me")).resolves.toBe(false)
  })

  it("reports rejected clipboard writes without throwing", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Permission denied"))

    await expect(copyText("phuong@powoftech.me", { writeText })).resolves.toBe(false)
  })
})
