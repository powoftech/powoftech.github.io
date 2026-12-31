import type { ComponentPropsWithRef } from "react"

import "./GlassButton.css"

/** A button that floats over the sky. Glass is only for controls, never for content. */
export function GlassButton({ className, ...props }: ComponentPropsWithRef<"button">) {
  return (
    <button
      {...props}
      className={className ? `glass-button ${className}` : "glass-button"}
      type="button"
    />
  )
}
