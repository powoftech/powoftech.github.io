import { useRef } from "react"

import { SheetHandle } from "../components/atoms/SheetHandle"
import { ContactList } from "../components/organisms/ContactList"
import { SiteFooter } from "../components/organisms/SiteFooter"
import { SkyHero } from "../components/organisms/SkyHero"
import { TopBar } from "../components/organisms/TopBar"
import { copy } from "../content/copy"
import { usePassedTop } from "../lib/usePassedTop"

import "./App.css"

export function App() {
  const title = useRef<HTMLHeadingElement>(null)
  const sheetEdge = useRef<HTMLSpanElement>(null)
  const arrival = useRef<HTMLSpanElement>(null)
  const scrolledDown = usePassedTop(arrival, 0)

  return (
    <>
      <TopBar sheetEdge={sheetEdge} title={title} />
      <main id="top">
        <span className="arrival" ref={arrival} />
        <SkyHero titleRef={title} />
        <div className="sheet" data-waiting={scrolledDown || undefined}>
          <span className="sheet__edge" ref={sheetEdge} />
          <SheetHandle href="#connect" label={copy.connect.show} />
          <div className="column">
            <ContactList />
          </div>
        </div>
      </main>
      <div className="column">
        <SiteFooter />
      </div>
    </>
  )
}
