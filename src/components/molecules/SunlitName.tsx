import type { Ref } from "react"

import { profile } from "../../content/profile"

import "./SunlitName.css"

interface SunlitNameProps {
  ref: Ref<HTMLHeadingElement>
}

/**
 * The name, standing on the horizon in front of the sun. A second copy of the letters shows only
 * inside the disc, in a color that can be read there. CSS writes that copy, which keeps it out of
 * text search and selection.
 */
export function SunlitName({ ref }: SunlitNameProps) {
  return (
    <>
      <h1 className="sunlit-name" id="name" ref={ref}>
        {profile.name}
      </h1>
      <div aria-hidden="true" className="sunlit-name__on-sun">
        <span className="sunlit-name" data-text={profile.name} />
      </div>
    </>
  )
}
