import type { ReactNode } from "react"

import { copy } from "../../content/copy"
import { Icon } from "../atoms/Icon"
import type { IconName } from "../atoms/Icon"

import "./ContactRow.css"

interface ContactRowProps {
  icon: IconName
  name: string
  value: string
  href: string
  /** Opens in a new tab and says so. */
  external?: boolean
  /** A control at the end of the row, such as a copy button. */
  children?: ReactNode
}

export function ContactRow({ icon, name, value, href, external, children }: ContactRowProps) {
  return (
    <li className="contact-row">
      <a
        className="contact-row__link"
        href={href}
        {...(external && { rel: "me noreferrer", target: "_blank" })}
      >
        <span className="contact-row__icon">
          <Icon name={icon} />
        </span>
        <span className="contact-row__name">{name}</span>
        <span className="contact-row__value">
          {value}
          {external && <span className="visually-hidden"> ({copy.connect.external})</span>}
        </span>
      </a>
      <span className="contact-row__trailing">
        {external ? <Icon name="external" size={14} /> : children}
      </span>
    </li>
  )
}
