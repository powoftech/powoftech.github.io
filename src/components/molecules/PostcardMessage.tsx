import { useId, useState } from "react"

import { copy } from "../../content/copy"
import { profile } from "../../content/profile"
import { mailto } from "../../lib/mailto"
import { Pill } from "../atoms/Pill"
import { CopyButton } from "./CopyButton"

import "./PostcardMessage.css"

const words = copy.postcard

/** Much longer, and some mail apps would cut the message off. */
const LIMIT = 280
const NEARLY_FULL = 40
const LONGEST_NAME = 40

/** On a small screen it would appear below the edge, where nobody looks for it. */
const showOnScreen = (part: HTMLElement | null) => part?.scrollIntoView({ block: "nearest" })

/**
 * The part of the postcard to write on and to sign, and what to do with it. The message goes to the
 * visitor's own mail app and nowhere else. A page can't tell if there is one, so after sending it
 * asks, and the message can also be copied.
 */
export function PostcardMessage({ city }: { city?: string }) {
  const [message, setMessage] = useState("")
  const [name, setName] = useState("")
  const [sent, setSent] = useState(false)
  const roomId = useId()
  const room = LIMIT - message.length

  const signature = name.trim()
  const text = [message, signature].filter(Boolean).join("\n\n")
  const subject = signature ? `${words.subjectFrom} ${signature}` : words.subject

  return (
    <div className="postcard-message">
      <textarea
        aria-describedby={roomId}
        aria-label={words.label}
        className="postcard-message__text"
        maxLength={LIMIT}
        onChange={(event) => setMessage(event.target.value)}
        placeholder={city ? `${words.hintFrom} ${city}…` : `${words.hint}…`}
        value={message}
      />
      <label className="postcard-message__from">
        {words.from}
        <input
          autoComplete="name"
          className="postcard-message__name"
          maxLength={LONGEST_NAME}
          onChange={(event) => setName(event.target.value)}
          placeholder={words.name}
          type="text"
          value={name}
        />
      </label>
      <div className="postcard-message__actions">
        <span className="postcard-message__room" id={roomId}>
          {room <= NEARLY_FULL && !sent && `${room} ${words.room}`}
        </span>
        <Pill
          className="postcard-message__send"
          href={mailto(profile.email, { subject, body: text })}
          onClick={() => setSent(true)}
          tone="solid"
        >
          {words.send}
        </Pill>
      </div>
      {sent && (
        <div className="postcard-message__help" ref={showOnScreen}>
          {text && <CopyButton value={text} words={copy.copyMessage} />}
        </div>
      )}
    </div>
  )
}
