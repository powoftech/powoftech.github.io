import type { ComponentPropsWithRef } from "react"

import "./Glass.css"

type GlassProps<T extends "a" | "button"> = { as: T } & ComponentPropsWithRef<T>

/** A floating glass surface. Reserved for navigation and controls, never for content. */
export function Glass<T extends "a" | "button">({ as, className, ...props }: GlassProps<T>) {
  const Element = as as "div"
  return (
    <Element
      {...(props as ComponentPropsWithRef<"div">)}
      className={className ? `glass ${className}` : "glass"}
    />
  )
}
