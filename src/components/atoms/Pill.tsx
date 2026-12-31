import type { ComponentPropsWithRef } from "react"

import "./Pill.css"

type PillProps = {
  /** Solid for the main thing to do, quiet beside it, and plain where it stands on its own. */
  tone?: "solid" | "quiet" | "plain"
} & (
  | (ComponentPropsWithRef<"a"> & { href: string })
  | (ComponentPropsWithRef<"button"> & { href?: undefined })
)

/** A rounded control on the page. A link if it leads somewhere, and a button if it does something. */
export function Pill({ tone = "quiet", className = "", ...props }: PillProps) {
  const shared = { className: `pill ${className}`.trim(), "data-tone": tone }
  return props.href === undefined ? (
    <button type="button" {...props} {...shared} />
  ) : (
    <a {...props} {...shared} />
  )
}
