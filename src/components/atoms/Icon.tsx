import { faGithub } from "@fortawesome/free-brands-svg-icons/faGithub"
import { faGitlab } from "@fortawesome/free-brands-svg-icons/faGitlab"
import { faLinkedin } from "@fortawesome/free-brands-svg-icons/faLinkedin"
import { faXTwitter } from "@fortawesome/free-brands-svg-icons/faXTwitter"
import { faCopy } from "@fortawesome/free-regular-svg-icons/faCopy"
import { faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons/faArrowUpRightFromSquare"
import { faCheck } from "@fortawesome/free-solid-svg-icons/faCheck"
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons/faCircleExclamation"
import { faDroplet } from "@fortawesome/free-solid-svg-icons/faDroplet"
import { faEnvelope } from "@fortawesome/free-solid-svg-icons/faEnvelope"
import { faSnowflake } from "@fortawesome/free-solid-svg-icons/faSnowflake"
import { faTemperatureHalf } from "@fortawesome/free-solid-svg-icons/faTemperatureHalf"
import { faUmbrella } from "@fortawesome/free-solid-svg-icons/faUmbrella"
import { faWind } from "@fortawesome/free-solid-svg-icons/faWind"

const icons = {
  alert: faCircleExclamation,
  check: faCheck,
  copy: faCopy,
  external: faArrowUpRightFromSquare,
  github: faGithub,
  gitlab: faGitlab,
  humidity: faDroplet,
  linkedin: faLinkedin,
  mail: faEnvelope,
  rain: faUmbrella,
  snow: faSnowflake,
  temperature: faTemperatureHalf,
  wind: faWind,
  x: faXTwitter,
} as const

export type IconName = keyof typeof icons

interface IconProps {
  name: IconName
  size?: number
}

/**
 * A Font Awesome Free icon (CC BY 4.0), centered in a square so that wide and narrow icons line up.
 * Drawn directly from the icon's path, which prerenders cleanly and needs none of Font Awesome's
 * own scripts or styles. Always decorative: the text beside it carries the meaning.
 */
export function Icon({ name, size = 22 }: IconProps) {
  const [width, height, , , path] = icons[name].icon
  return (
    <svg aria-hidden="true" height={size} viewBox={`0 0 ${width} ${height}`} width={size}>
      <path d={String(path)} fill="currentColor" />
    </svg>
  )
}
