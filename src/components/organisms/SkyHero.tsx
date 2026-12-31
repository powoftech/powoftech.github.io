import { useRef } from "react"
import type { Ref } from "react"

import { copy } from "../../content/copy"
import { profile } from "../../content/profile"
import { describeMoment } from "../../features/sky/describe"
import { SkyCanvas } from "../../features/sky/SkyCanvas"
import { startOfDay } from "../../features/sky/time"
import { useSky } from "../../features/sky/useSky"
import { GlassButton } from "../atoms/GlassButton"
import { Icon } from "../atoms/Icon"
import { Sun } from "../atoms/Sun"
import { SunPath } from "../atoms/SunPath"
import { VisitorMarker } from "../atoms/VisitorMarker"
import { DayScrubber } from "../molecules/DayScrubber"
import { SunlitName } from "../molecules/SunlitName"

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
      <div className="sky-hero__sky">
        {sky && <SkyCanvas sky={sky} />}
        {sky && <SunPath day={startOfDay(sky.frame.instant)} />}
        <Sun />
        <SunlitName ref={titleRef} />
        {sky?.visitor && <VisitorMarker {...sky.visitor} />}
        {sky && <DayScrubber ref={scrubber} sky={sky} />}
      </div>
      <div className="sky-hero__row">
        {/* A new sentence is a new element, so its different width never counts as a shift. */}
        <p className="sky-hero__sentence" key={sentence}>
          {sentence}
        </p>
        {sky?.live && <p className="sky-hero__hint">{copy.sky.hint}</p>}
        {sky && !sky.live && (
          <GlassButton
            aria-label={copy.sky.backToNow}
            className="sky-hero__return"
            onClick={handleReturn}
          >
            <Icon name="return" size={15} />
            {copy.sky.now}
          </GlassButton>
        )}
      </div>
    </section>
  )
}
