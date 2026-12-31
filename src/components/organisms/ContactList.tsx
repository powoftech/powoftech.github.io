import { copy } from "../../content/copy"
import { profile, socialLinks } from "../../content/profile"
import { ContactRow } from "../molecules/ContactRow"
import { CopyButton } from "../molecules/CopyButton"

import "./ContactList.css"

export function ContactList() {
  return (
    <section aria-labelledby="connect" className="contact-list">
      <h2 className="contact-list__title" id="connect" tabIndex={-1}>
        {copy.connect.title}
      </h2>
      <ul className="contact-list__rows">
        <ContactRow
          href={`mailto:${profile.email}`}
          icon="mail"
          name={copy.connect.email}
          value={profile.email}
        >
          <CopyButton value={profile.email} />
        </ContactRow>
        {socialLinks.map(({ id, name, handle, url, icon }) => (
          <ContactRow external href={url} icon={icon} key={id} name={name} value={handle} />
        ))}
      </ul>
    </section>
  )
}
