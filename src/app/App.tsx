import { useRef } from "react"

import { SheetHandle } from "../components/atoms/SheetHandle"
import { SkipLink } from "../components/atoms/SkipLink"
import { Contacts } from "../components/organisms/Contacts"
import { SiteFooter } from "../components/organisms/SiteFooter"
import { SkyHero } from "../components/organisms/SkyHero"
import { copy } from "../content/copy"
import { profile } from "../content/profile"
import { formatDate } from "../features/sky/time"
import { useSkies } from "../features/sky/useSkies"
import { usePassedTop } from "../lib/usePassedTop"

import "./App.css"

export function App() {
  const skies = useSkies()
  const title = useRef<HTMLHeadingElement>(null)
  const arrival = useRef<HTMLSpanElement>(null)
  const scrolledDown = usePassedTop(arrival, 0)
  const titleGone = usePassedTop(title, 12)

  return (
    <>
      <SkipLink href="#connect" label={copy.nav.skip} />
      <main id="top">
        <span className="arrival" ref={arrival} />
        <SkyHero skies={skies} titleRef={title} />
        <div className="sheet" data-waiting={scrolledDown || undefined}>
          <SheetHandle
            href={titleGone ? "#top" : "#connect"}
            label={titleGone ? `${profile.name}, ${copy.nav.backToTop}` : copy.connect.show}
            raised={titleGone}
            title={profile.name}
          />
          <div className="column">
            <Contacts
              today={skies && formatDate(skies.home.frame.instant, profile.location)}
              visitorCity={skies?.visitor?.frame.place.city}
            />
          </div>
        </div>
      </main>
      <div className="column">
        <SiteFooter />
      </div>
    </>
  )
}
