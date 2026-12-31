import { IconMail } from "@tabler/icons-react"

import { CopyEmailButton } from "../components/ui/CopyEmailButton"
import { SocialLink } from "../components/ui/SocialLink"
import { profile, socialLinks } from "../content/profile"
import { usePreferences } from "../features/preferences/PreferenceContext"

export function Connect() {
  const { messages } = usePreferences()

  return (
    <section aria-labelledby="connect-title" className="connect" id="connect">
      <div className="page-shell">
        <h2 className="section-heading" id="connect-title">
          {messages.connect.title}
        </h2>
        <ul aria-label={messages.a11y.connectLinks} className="connect-list">
          <li className="connect-row connect-row--email">
            <span className="connect-row__identity">
              <IconMail aria-hidden="true" size={24} stroke={1.5} />
              <span className="connect-row__name">{messages.connect.emailLabel}</span>
            </span>
            <a className="connect-row__email" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
            <CopyEmailButton />
          </li>
          {socialLinks.map((link) => (
            <li key={link.id}>
              <SocialLink link={link} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
