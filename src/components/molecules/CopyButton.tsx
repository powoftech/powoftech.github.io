import { useEffect, useRef, useState } from "react"

import { copyText } from "../../lib/clipboard"
import { Icon } from "../atoms/Icon"
import type { IconName } from "../atoms/Icon"
import { Pill } from "../atoms/Pill"

import "./CopyButton.css"

type Status = "idle" | "copied" | "failed"

const RESET_AFTER = 2500

interface CopyButtonProps {
  value: string
  words: {
    /** Who needs it, for a button that not everyone does. It is then a quiet one, in words only. */
    question?: string
    action: string
    /** The action for people who can't see what is beside it. */
    label: string
    copied: string
    retry: string
    copiedStatus: string
    failedStatus: string
  }
  /** Only the icon where there is little room. */
  compact?: boolean
}

export function CopyButton({ value, words, compact }: CopyButtonProps) {
  const [status, setStatus] = useState<Status>("idle")
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function handleCopy() {
    window.clearTimeout(timer.current)
    const copied = await copyText(value, navigator.clipboard)
    setStatus(copied ? "copied" : "failed")
    if (copied) timer.current = window.setTimeout(() => setStatus("idle"), RESET_AFTER)
  }

  const views: Record<Status, { icon: IconName; label: string; status: string }> = {
    idle: { icon: "copy", label: words.action, status: "" },
    copied: { icon: "check", label: words.copied, status: words.copiedStatus },
    failed: { icon: "alert", label: words.retry, status: words.failedStatus },
  }
  const view = views[status]
  return (
    <>
      <Pill
        aria-label={status === "idle" ? words.label : undefined}
        className="copy-button"
        data-compact={compact || undefined}
        onClick={handleCopy}
        tone={words.question ? "plain" : "quiet"}
      >
        {words.question && status === "idle" ? (
          <span className="copy-button__question">{words.question}</span>
        ) : (
          <Icon name={view.icon} size={15} />
        )}
        <span className="copy-button__label">{view.label}</span>
      </Pill>
      <span className="visually-hidden" role="status">
        {view.status}
      </span>
    </>
  )
}
