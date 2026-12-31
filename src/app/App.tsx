import { useRef } from "react"

import { ContactList } from "../components/organisms/ContactList"
import { SiteFooter } from "../components/organisms/SiteFooter"
import { SkyHero } from "../components/organisms/SkyHero"
import { TopBar } from "../components/organisms/TopBar"

import "./App.css"

export function App() {
  const title = useRef<HTMLHeadingElement>(null)
  const sheetEdge = useRef<HTMLSpanElement>(null)

  return (
    <>
      <TopBar sheetEdge={sheetEdge} title={title} />
      <main id="top">
        <SkyHero titleRef={title} />
        <div className="sheet">
          <span className="sheet__edge" ref={sheetEdge} />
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
