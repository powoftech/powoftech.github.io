import { faCopy } from "@fortawesome/free-regular-svg-icons/faCopy"
import { faCheck } from "@fortawesome/free-solid-svg-icons/faCheck"
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons/faCircleExclamation"
import { faDroplet } from "@fortawesome/free-solid-svg-icons/faDroplet"
import { faLungs } from "@fortawesome/free-solid-svg-icons/faLungs"
import { faSnowflake } from "@fortawesome/free-solid-svg-icons/faSnowflake"
import { faSun } from "@fortawesome/free-solid-svg-icons/faSun"
import { faTemperatureHalf } from "@fortawesome/free-solid-svg-icons/faTemperatureHalf"
import { faUmbrella } from "@fortawesome/free-solid-svg-icons/faUmbrella"
import { faWind } from "@fortawesome/free-solid-svg-icons/faWind"
import { faXmark } from "@fortawesome/free-solid-svg-icons/faXmark"

const icons = {
  air: faLungs,
  alert: faCircleExclamation,
  check: faCheck,
  close: faXmark,
  copy: faCopy,
  humidity: faDroplet,
  rain: faUmbrella,
  snow: faSnowflake,
  temperature: faTemperatureHalf,
  uv: faSun,
  wind: faWind,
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
