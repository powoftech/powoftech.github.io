import type { Ref } from "react"

import { profile } from "../../content/profile"

import "./SunlitName.css"

/** Letters written by CSS, which keeps them out of text search, selection and screen readers. */
const Copy = ({ outline = false }) => (
  <span
    aria-hidden="true"
    className="letters"
    data-outline={outline || undefined}
    data-text={profile.name}
  />
)

interface SunlitNameProps {
  /** For the one that is the page's heading. Without it, the letters are only a picture. */
  headingRef?: Ref<HTMLHeadingElement>
}

/**
 * The name, standing on the horizon in front of the sun. A second set of letters shows only inside
 * the disc, in a color that can be read there. Each set can fill up like a thermometer: solid up to
 * `--level`, and outlined above it.
 */
export function SunlitName({ headingRef }: SunlitNameProps) {
  return (
    <>
      {headingRef ? (
        <h1 className="letters" id="name" ref={headingRef}>
          {profile.name}
        </h1>
      ) : (
        <Copy />
      )}
      <Copy outline />
      <div className="letters-on-sun">
        <Copy />
        <Copy outline />
      </div>
    </>
  )
}
