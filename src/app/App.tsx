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
import { useRest } from "../lib/useRest"

import "./App.css"

export function App() {
  const skies = useSkies()
  const title = useRef<HTMLHeadingElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const titleGone = usePassedTop(title, 12)
  const resting = useRest(sheet)

  return (
    <>
      <SkipLink href="#connect" label={copy.nav.skip} />
      <main id="top">
        <SkyHero skies={skies} titleRef={title} />
        <div className="sheet" data-resting={resting || undefined} ref={sheet}>
          <span className="sheet__edge" data-glide="sheet" />
          <SheetHandle
            glide="handle"
            href={titleGone ? "#top" : "#connect"}
            label={titleGone ? `${profile.name}, ${copy.nav.backToTop}` : copy.connect.show}
            raised={titleGone}
            title={profile.name}
          />
          <div className="column">
            <Contacts
              today={skies && formatDate(skies.now, profile.location)}
              visitorCity={skies?.visitor?.place.city}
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
