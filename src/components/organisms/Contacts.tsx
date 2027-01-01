import { useRef, useState } from "react"
import type { CSSProperties } from "react"

import { copy } from "../../content/copy"
import { profile, socialLinks } from "../../content/profile"
import { useGlide } from "../../lib/useGlide"
import { useSendForm } from "../../lib/useSendForm"
import { Pill } from "../atoms/Pill"
import { Postmark } from "../atoms/Postmark"
import { SkyStamp } from "../atoms/SkyStamp"
import { ContactLine } from "../molecules/ContactLine"
import { CopyButton } from "../molecules/CopyButton"
import { PostcardMessage } from "../molecules/PostcardMessage"

import "./Contacts.css"

type View = "addresses" | "postcard"

interface ContactsProps {
  /** The date in the city. Null while prerendering. */
  today: string | null
  /** Where the visitor seems to be, if that is somewhere else. */
  visitorCity?: string
}

const words = copy.connect
const { city, country } = profile.location
const count = socialLinks.length + 1

/** Every address, which can turn into a postcard to write on. They stay the same links throughout. */
export function Contacts({ today, visitorCity }: ContactsProps) {
  const [view, setView] = useState<View>("addresses")
  // What is on the card waits until someone wants it, and then stays, with whatever they wrote.
  const [opened, setOpened] = useState(false)
  const section = useRef<HTMLElement>(null)
  const stack = useRef<HTMLDivElement>(null)
  const glide = useGlide(section)
  const { status, send, startOver } = useSendForm(profile.postcardForm)
  const isPostcard = view === "postcard"
  const stamp = <SkyStamp glide="stamp" />

  function swap() {
    glide(() => {
      setView(isPostcard ? "addresses" : "postcard")
      setOpened(true)
    })
    // A short screen can't show both without moving the page. Nothing happens where it can.
    stack.current?.scrollIntoView({ block: "nearest" })
  }

  return (
    <section aria-labelledby="connect" className="contacts" data-view={view} ref={section}>
      <h2 className="contacts__title visually-hidden" id="connect" tabIndex={-1}>
        {words.title}
      </h2>
      <div className="contacts__frame" style={{ "--count": count } as CSSProperties}>
        <div className="contacts__stack" ref={stack}>
          <div className="postcard" data-glide="postcard">
            <span className="postcard__paper" />
            {opened && (
              <PostcardMessage
                city={visitorCity}
                onSend={send}
                onStartOver={startOver}
                status={status}
              />
            )}
            <div className="postcard__recipient">
              {opened && (
                <p className="postcard__to">
                  {copy.postcard.to} <strong>{profile.name}</strong>
                </p>
              )}
              <span className="postcard__corner">
                {isPostcard && stamp}
                {status === "sent" && today && (
                  <Postmark city={city} country={country} date={today} />
                )}
              </span>
            </div>
          </div>
          <ul className="contacts__lines">
            <ContactLine depth={0} index={0} name={words.email} url={`mailto:${profile.email}`}>
              <CopyButton compact value={profile.email} words={copy.copyEmail} />
            </ContactLine>
            {socialLinks.map(({ name, url }, index) => (
              <ContactLine
                depth={(index + 1) / (count - 1)}
                external={words.external}
                index={index + 1}
                key={name}
                name={name}
                url={url}
              />
            ))}
          </ul>
          <Pill className="contacts__swap" onClick={swap} tone="plain">
            {!isPostcard && stamp}
            <span data-glide="swap">{isPostcard ? words.toAddresses : words.toPostcard}</span>
          </Pill>
        </div>
      </div>
    </section>
  )
}
