import { useEffect, useId, useRef, useState } from "react"
import type { FormEvent } from "react"
import { flushSync } from "react-dom"

import { copy } from "../../content/copy"
import { profile } from "../../content/profile"
import { mailto } from "../../lib/mailto"
import type { FormFields } from "../../lib/sendForm"
import type { SendStatus } from "../../lib/useSendForm"
import { Icon } from "../atoms/Icon"
import { Pill } from "../atoms/Pill"
import { Spinner } from "../atoms/Spinner"

import "./PostcardMessage.css"

const words = copy.postcard

/** Much longer, and some mail apps would cut the message off, which are there for when it can't be sent. */
const LIMIT = 280
const NEARLY_FULL = 40
const LONGEST_NAME = 40

const buttons: Record<SendStatus, string> = {
  writing: words.send,
  sending: words.sending,
  sent: words.another,
  failed: words.again,
  "wrong-address": words.again,
}

interface PostcardMessageProps {
  city?: string
  status: SendStatus
  onSend: (fields: FormFields) => void
  onStartOver: () => void
}

/**
 * The part of the postcard to write on and to sign, and what to do with it. A card that is on its way
 * can't be changed any more. What is written stays here if it can't be sent, and can go through the
 * visitor's own mail app instead.
 */
export function PostcardMessage({ city, status, onSend, onStartOver }: PostcardMessageProps) {
  const [message, setMessage] = useState("")
  const [name, setName] = useState("")
  const [address, setAddress] = useState("")
  const writing = useRef<HTMLTextAreaElement>(null)
  const replyTo = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const note = useRef<HTMLDivElement>(null)
  const roomId = useId()
  const room = LIMIT - message.length
  const isSending = status === "sending"
  const isGone = isSending || status === "sent"

  const signature = name.trim()
  const subject = signature ? `${words.subjectFrom} ${signature}` : words.subject

  useEffect(() => {
    // On a small screen it would appear below the edge, where nobody looks for it.
    if (status !== "writing") note.current?.scrollIntoView({ block: "nearest" })
    if (status === "wrong-address") replyTo.current?.focus()
  }, [status])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (isSending) return
    if (status === "sent") {
      flushSync(() => {
        setMessage("")
        onStartOver()
      })
      writing.current?.focus()
      return
    }
    // Puts away the keyboard of a phone, which would hide what happens on the card.
    button.current?.focus()
    onSend({ message, subject, name: signature, email: address })
  }

  return (
    <form className="postcard-message" data-status={status} onSubmit={handleSubmit}>
      <fieldset className="postcard-message__writing" disabled={isGone}>
        <textarea
          aria-describedby={roomId}
          aria-label={words.label}
          className="postcard-message__text"
          maxLength={LIMIT}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={city ? `${words.hintFrom} ${city}…` : `${words.hint}…`}
          ref={writing}
          required
          value={message}
        />
        <label className="postcard-message__field postcard-message__from">
          {words.from}
          <input
            autoComplete="name"
            className="postcard-message__input"
            maxLength={LONGEST_NAME}
            onChange={(event) => setName(event.target.value)}
            placeholder={words.name}
            type="text"
            value={name}
          />
        </label>
        <label className="postcard-message__field postcard-message__reply">
          {words.replyTo}
          <input
            autoComplete="email"
            className="postcard-message__input"
            onChange={(event) => setAddress(event.target.value)}
            placeholder={words.address}
            ref={replyTo}
            type="email"
            value={address}
          />
        </label>
      </fieldset>
      <div className="postcard-message__actions">
        <span className="postcard-message__room" id={roomId}>
          {room <= NEARLY_FULL && !isGone && `${room} ${words.room}`}
        </span>
        {/* Not `disabled`, or keyboards and screen readers would lose their place on the page. */}
        <Pill
          aria-disabled={isSending || undefined}
          className="postcard-message__send"
          ref={button}
          tone={status === "sent" ? "quiet" : "solid"}
          type="submit"
        >
          {isSending && <Spinner />}
          {buttons[status]}
        </Pill>
      </div>
      <div className="postcard-message__note" ref={note} role="status">
        {status === "sent" && (
          <p>
            <Icon name="check" size={15} />
            {words.sent} {profile.name}.
          </p>
        )}
        {status === "wrong-address" && <p>{words.wrongAddress}</p>}
        {status === "failed" && (
          <Pill
            href={mailto(profile.email, {
              subject,
              body: [message, signature].filter(Boolean).join("\n\n"),
            })}
            tone="plain"
          >
            <span className="postcard-message__why">{words.failed}</span>
            {words.byEmail}
          </Pill>
        )}
      </div>
    </form>
  )
}
