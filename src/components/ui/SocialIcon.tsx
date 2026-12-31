import {
  IconBrandGithub,
  IconBrandGitlab,
  IconBrandLinkedin,
  IconBrandX,
} from "@tabler/icons-react"

import type { SocialIcon as SocialIconName } from "../../content/profile"

interface SocialIconProps {
  name: SocialIconName
  size?: number
  className?: string
}

const icons = {
  github: IconBrandGithub,
  gitlab: IconBrandGitlab,
  linkedin: IconBrandLinkedin,
  x: IconBrandX,
} as const

export function SocialIcon({ name, size = 20, className }: SocialIconProps) {
  const Icon = icons[name]
  return <Icon aria-hidden="true" className={className} size={size} stroke={1.5} />
}
