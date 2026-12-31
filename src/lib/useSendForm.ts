import { useState } from "react"

import { sendForm } from "./sendForm"
import type { FormFields, Outcome } from "./sendForm"

export type SendStatus = "writing" | "sending" | Outcome

/** Sends a form, and knows how far that is. */
export function useSendForm(url: string) {
  const [status, setStatus] = useState<SendStatus>("writing")

  async function send(fields: FormFields) {
    setStatus("sending")
    setStatus(await sendForm(url, fields))
  }

  return { status, send, startOver: () => setStatus("writing") }
}
