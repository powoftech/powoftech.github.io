import { useRef } from "react"
import type { Ref } from "react"

import { copy } from "../../content/copy"
import { profile } from "../../content/profile"
import { describeMoment } from "../../features/sky/describe"
import { SkyCanvas } from "../../features/sky/SkyCanvas"
import { useSky } from "../../features/sky/useSky"
import { Glass } from "../atoms/Glass"
import { DayScrubber } from "../molecules/DayScrubber"

import "./SkyHero.css"

interface SkyHeroProps {
  titleRef: Ref<HTMLHeadingElement>
}

export function SkyHero({ titleRef }: SkyHeroProps) {
  const sky = useSky()
  const scrubber = useRef<HTMLInputElement>(null)
  const { city, country } = profile.location

  const sentence = sky ? describeMoment(sky.moment) : `${city}, ${country}`

  function handleReturn() {
    // The button is about to go away, so hand keyboard focus back to the sun.
    scrubber.current?.focus({ preventScroll: true })
    sky?.returnToNow()
  }

  return (
    <section aria-labelledby="name" className="sky-hero">
      {sky && <SkyCanvas sky={sky} />}
      <DayScrubber inputRef={scrubber} sky={sky} />
      <div className="sky-hero__text">
        <h1 className="sky-hero__name" id="name" ref={titleRef}>
          {profile.name}
        </h1>
        {/* A new sentence is a new element, so its different width never counts as a shift. */}
        <p className="sky-hero__sentence" key={sentence}>
          {sentence}
        </p>
        <div className="sky-hero__action">
          {sky &&
            (sky.live ? (
              <p>{copy.sky.hint}</p>
            ) : (
              <Glass as="button" className="sky-hero__return" onClick={handleReturn} type="button">
                {copy.sky.backToNow}
              </Glass>
            ))}
        </div>
      </div>
    </section>
  )
}
