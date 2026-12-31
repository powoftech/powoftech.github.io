import type { CSSProperties, ReactNode } from "react"

import { profile } from "../../content/profile"
import { readableAddress, splitAround } from "../../lib/splitAround"
import { Address } from "../atoms/Address"

import "./ContactLine.css"

interface ContactLineProps {
  name: string
  url: string
  /** What to say after the address, such as that it opens in a new tab. Those links do. */
  external?: string
  /** Where the line is in the list, from 0. */
  index: number
  /** How deep into the sky its color comes from, from 0 at the top to 1 at the horizon. */
  depth: number
  /** A control beside the address, such as a copy button. */
  children?: ReactNode
}

export function ContactLine({ name, url, external, index, depth, children }: ContactLineProps) {
  const address = readableAddress(url)
  return (
    <li className="contact-line" style={{ "--index": index, "--depth": depth } as CSSProperties}>
      <a
        aria-label={`${name}, ${address}${external ? ` (${external})` : ""}`}
        className="contact-line__link"
        href={url}
        {...(external && { rel: "me noreferrer", target: "_blank" })}
      >
        <span className="contact-line__address" data-glide={name}>
          <Address {...splitAround(address, profile.username)} />
        </span>
      </a>
      {children && <span className="contact-line__control">{children}</span>}
    </li>
  )
}
