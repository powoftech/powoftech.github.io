import type { RefObject } from "react"

import { copy } from "../../content/copy"
import { profile } from "../../content/profile"
import { usePassedTop } from "../../lib/usePassedTop"
import { Glass } from "../atoms/Glass"

import "./TopBar.css"

interface TopBarProps {
  /** The large name. The bar only appears once this one is out of view. */
  title: RefObject<Element | null>
  /** Marks the top of the sheet, so the glass knows what it is floating over. */
  sheetEdge: RefObject<Element | null>
}

export function TopBar({ title, sheetEdge }: TopBarProps) {
  const titleGone = usePassedTop(title, 56)
  const overSheet = usePassedTop(sheetEdge, 36)

  return (
    <>
      <a className="skip-link" href="#connect">
        {copy.nav.skip}
      </a>
      <Glass
        aria-label={`${profile.name}, ${copy.nav.backToTop}`}
        as="a"
        className="top-bar"
        data-over={overSheet ? "sheet" : "sky"}
        data-shown={titleGone || undefined}
        href="#top"
        inert={!titleGone}
      >
        {profile.name}
      </Glass>
    </>
  )
}
