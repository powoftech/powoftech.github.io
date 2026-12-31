import { IconAlertCircle, IconCheck, IconCopy } from "@tabler/icons-react"
import { useEffect, useRef, useState } from "react"

import { profile } from "../../content/profile"
import { usePreferences } from "../../features/preferences/PreferenceContext"
import { copyText } from "../../utils/clipboard"

type CopyStatus = "idle" | "copied" | "error"

export function CopyEmailButton() {
  const { messages } = usePreferences()
  const [status, setStatus] = useState<CopyStatus>("idle")
  const resetTimer = useRef<number | undefined>(undefined)

  useEffect(
    () => () => {
      if (resetTimer.current !== undefined) window.clearTimeout(resetTimer.current)
    },
    [],
  )

  async function handleCopy() {
    if (resetTimer.current !== undefined) window.clearTimeout(resetTimer.current)
    const copied = await copyText(profile.email, navigator.clipboard)
    setStatus(copied ? "copied" : "error")

    if (copied) resetTimer.current = window.setTimeout(() => setStatus("idle"), 2500)
  }

  const label =
    status === "copied"
      ? messages.actions.copied
      : status === "error"
        ? messages.actions.tryAgain
        : messages.actions.copy
  const Icon = status === "copied" ? IconCheck : status === "error" ? IconAlertCircle : IconCopy
  const feedback = status === "copied" ? messages.a11y.copySuccess : messages.a11y.copyError

  return (
    <>
      <button
        aria-describedby="copy-email-status"
        aria-label={messages.actions.copyEmail}
        className="copy-email"
        onClick={handleCopy}
        title={messages.actions.copyEmail}
        type="button"
      >
        <Icon aria-hidden="true" size={18} stroke={1.75} />
        <span>{label}</span>
      </button>
      <span className="sr-only" id="copy-email-status" role="status">
        {status === "idle" ? "" : feedback}
      </span>
    </>
  )
}
