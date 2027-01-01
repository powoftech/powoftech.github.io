import { useState } from "react"

import { sendForm } from "./sendForm"
import type { FormFields, Outcome } from "./sendForm"

/** An answer that comes at once would leave no time to see that something was sent. */
const AT_LEAST = 700

export type SendStatus = "writing" | "sending" | Outcome

/** Sends a form, and knows how far that is. */
export function useSendForm(url: string) {
  const [status, setStatus] = useState<SendStatus>("writing")

  async function send(fields: FormFields) {
    setStatus("sending")
    const [outcome] = await Promise.all([
      sendForm(url, fields),
      new Promise((resolve) => setTimeout(resolve, AT_LEAST)),
    ])
    setStatus(outcome)
  }

  return { status, send, startOver: () => setStatus("writing") }
}
