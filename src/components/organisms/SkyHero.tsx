import type { Ref } from "react"

import { profile } from "../../content/profile"
import { describeLines } from "../../features/sky/describe"
import { atRest, effectsOf, sharedScale, unitsFor } from "../../features/sky/measures"
import { SkyCanvas } from "../../features/sky/SkyCanvas"
import { useExploring } from "../../features/sky/useExploring"
import type { Side } from "../../features/sky/useExploring"
import type { Skies, Sky } from "../../features/sky/useSkies"
import { hourAt } from "../../features/sky/weather"
import { SkyBackdrop } from "../atoms/SkyBackdrop"
import { SkyMist } from "../atoms/SkyMist"
import { SkyPane } from "./SkyPane"

import "./SkyHero.css"

interface SkyHeroProps {
  /** Null while prerendering. */
  skies: Skies | null
  titleRef: Ref<HTMLHeadingElement>
}

/** The heading: the sky over the city, with the visitor's own sky beside it once it is known. */
export function SkyHero({ skies, titleRef }: SkyHeroProps) {
  const exploring = useExploring(skies)
  const { measure, chosen, wide, skyHandlers, onHeroLeave } = exploring
  const { city, country } = profile.location
  const units = skies?.units ?? unitsFor()

  function toSide(side: Side, sky: Sky) {
    const { weather } = sky
    const shown = weather && (chosen === null ? weather.current : hourAt(weather, chosen))
    const effects = shown ? effectsOf(measure, shown) : atRest
    return { side, sky, shown, effects }
  }

  const home = skies && toSide("home", skies.home)
  const visitor = skies?.visitor && toSide("visitor", skies.visitor)
  // The heading comes first for keyboards and screen readers, and with it the side it stands on.
  const sides = [home, visitor].filter((side) => side !== null && side !== undefined)
  const hours = sides.flatMap(({ sky }) => sky.weather?.hourly ?? [])
  const scale = measure && sharedScale(measure, hours, units)
  const lines =
    measure &&
    skies &&
    describeLines(
      measure,
      { now: skies.now, chosen },
      sides.map(({ sky }) => sky),
      units,
    )

  return (
    <section
      aria-labelledby="name"
      className="sky-hero"
      data-skies={visitor ? "two" : undefined}
      data-wide={visitor && wide ? wide : undefined}
      onPointerLeave={onHeroLeave}
    >
      <SkyBackdrop frame={home?.sky.frame} side="home" />
      {visitor && <SkyBackdrop frame={visitor.sky.frame} side="visitor" />}
      {sides.length > 0 && <SkyCanvas skies={sides} />}
      {sides.map(({ side, sky, effects }) => (
        <SkyMist acting={measure} effects={effects} frame={sky.frame} key={side} side={side} />
      ))}
      <span className="sky-hero__edge" />
      {/* Below the panes, which let everything through to it except for what can be pressed. */}
      <div className="sky-hero__surface" {...skyHandlers} />
      <SkyPane
        complete={skies?.settled ?? false}
        detail={country}
        effects={home?.effects}
        exploring={exploring}
        headingRef={titleRef}
        city={city}
        now={skies?.now ?? 0}
        scale={scale}
        shared={Boolean(visitor)}
        side="home"
        sky={skies?.home ?? null}
        units={units}
      />
      {visitor && (
        <SkyPane
          complete
          detail=""
          effects={visitor.effects}
          exploring={exploring}
          city={visitor.sky.place.city}
          now={skies.now}
          scale={scale}
          shared
          side="visitor"
          sky={visitor.sky}
          units={units}
        />
      )}
      <p aria-live="polite" className="visually-hidden">
        {lines}
      </p>
    </section>
  )
}
