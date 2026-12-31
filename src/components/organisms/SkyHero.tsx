import type { CSSProperties, Ref } from "react"

import { profile } from "../../content/profile"
import { describeLines } from "../../features/sky/describe"
import { skyVariables } from "../../features/sky/frame"
import { atRest, effectsOf, sharedScale, unitsFor } from "../../features/sky/measures"
import { SkyCanvas } from "../../features/sky/SkyCanvas"
import { useExploring } from "../../features/sky/useExploring"
import type { Side } from "../../features/sky/useExploring"
import { useSkies } from "../../features/sky/useSkies"
import type { Sky } from "../../features/sky/useSkies"
import { SkyBackdrop } from "../atoms/SkyBackdrop"
import { SkyMist } from "../atoms/SkyMist"
import { SkyPane } from "./SkyPane"

import "./SkyHero.css"

interface SkyHeroProps {
  titleRef: Ref<HTMLHeadingElement>
}

/** The heading: the sky over the city, with the visitor's own sky beside it once it is known. */
export function SkyHero({ titleRef }: SkyHeroProps) {
  const skies = useSkies()
  const exploring = useExploring()
  const { measure, hour, wide, skyHandlers, onHeroLeave } = exploring
  const { city, country } = profile.location
  const units = skies?.units ?? unitsFor()

  function toSide(side: Side, sky: Sky) {
    const { weather } = sky
    const shown = weather && (hour === null ? weather.current : weather.hourly[hour]!)
    const effects = shown ? effectsOf(measure, shown) : atRest
    const acting = { "--level": effects.level, "--lean": effects.lean, "--mist": effects.mist }
    return {
      side,
      sky,
      shown,
      effects,
      // The page itself already has the colors of the city's sky.
      variables: {
        ...acting,
        ...(side === "visitor" && skyVariables(sky.frame)),
      } as CSSProperties,
    }
  }

  const home = skies && toSide("home", skies.home)
  const visitor = skies?.visitor && toSide("visitor", skies.visitor)
  // The heading comes first for keyboards and screen readers, and with it the side it stands on.
  const sides = [home, visitor].filter((side) => side !== null && side !== undefined)
  const forecasts = sides.flatMap(({ sky }) =>
    sky.weather ? [{ city: sky.frame.place.city, weather: sky.weather }] : [],
  )
  const scale =
    measure && forecasts.length > 0
      ? sharedScale(
          measure,
          forecasts.map(({ weather }) => weather.hourly),
        )
      : null

  return (
    <section
      aria-labelledby="name"
      className="sky-hero"
      data-skies={visitor ? "two" : undefined}
      data-wide={visitor && wide ? wide : undefined}
      onPointerLeave={onHeroLeave}
    >
      <SkyBackdrop side="home" />
      {visitor && <SkyBackdrop side="visitor" variables={visitor.variables} />}
      {sides.length > 0 && <SkyCanvas skies={sides} />}
      {sides.map(({ side, variables }) => (
        <SkyMist key={side} side={side} variables={variables} />
      ))}
      <span className="sky-hero__edge" />
      <SkyPane
        complete={skies?.settled ?? false}
        detail={country}
        exploring={exploring}
        headingRef={titleRef}
        city={city}
        scale={scale}
        shared={Boolean(visitor)}
        side="home"
        sky={skies?.home ?? null}
        units={units}
        variables={home?.variables}
      />
      {visitor && (
        <SkyPane
          complete
          detail=""
          exploring={exploring}
          city={visitor.sky.frame.place.city}
          scale={scale}
          shared
          side="visitor"
          sky={visitor.sky}
          units={units}
          variables={visitor.variables}
        />
      )}
      <div className="sky-hero__surface" {...skyHandlers} />
      <p aria-live="polite" className="visually-hidden">
        {measure && forecasts.length > 0 && describeLines(measure, hour, forecasts, units)}
      </p>
    </section>
  )
}
