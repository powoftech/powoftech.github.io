import { useEffect, useRef, useState } from "react"

import { copy } from "../../content/copy"
import { copyText } from "../../lib/clipboard"
import { Icon } from "../atoms/Icon"
import type { IconName } from "../atoms/Icon"

import "./CopyButton.css"

type Status = "idle" | "copied" | "failed"

const text = copy.copyEmail
const views: Record<Status, { icon: IconName; label: string; status: string }> = {
  idle: { icon: "copy", label: text.action, status: "" },
  copied: { icon: "check", label: text.copied, status: text.copiedStatus },
  failed: { icon: "alert", label: text.retry, status: text.failedStatus },
}

const RESET_AFTER = 2500

interface CopyButtonProps {
  value: string
}

export function CopyButton({ value }: CopyButtonProps) {
  const [status, setStatus] = useState<Status>("idle")
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function handleCopy() {
    window.clearTimeout(timer.current)
    const copied = await copyText(value, navigator.clipboard)
    setStatus(copied ? "copied" : "failed")
    if (copied) timer.current = window.setTimeout(() => setStatus("idle"), RESET_AFTER)
  }

  const view = views[status]
  return (
    <>
      <button
        aria-label={status === "idle" ? text.label : undefined}
        className="copy-button"
        onClick={handleCopy}
        type="button"
      >
        <Icon name={view.icon} size={15} />
        {view.label}
      </button>
      <span className="visually-hidden" role="status">
        {view.status}
      </span>
    </>
  )
}
