import { IconArrowUpRight } from "@tabler/icons-react"

import type { SocialLink as SocialLinkData } from "../../content/profile"
import { usePreferences } from "../../features/preferences/PreferenceContext"
import { SocialIcon } from "./SocialIcon"

interface SocialLinkProps {
  link: SocialLinkData
}

export function SocialLink({ link }: SocialLinkProps) {
  const { messages } = usePreferences()

  return (
    <a className="social-link" href={link.url} rel="noreferrer" target="_blank">
      <span className="social-link__identity">
        <SocialIcon name={link.icon} size={24} />
        <span className="social-link__name">{link.name}</span>
      </span>
      <span className="social-link__handle">{link.handle}</span>
      <IconArrowUpRight aria-hidden="true" className="social-link__arrow" size={20} stroke={1.5} />
      <span className="sr-only">({messages.a11y.external})</span>
    </a>
  )
}
