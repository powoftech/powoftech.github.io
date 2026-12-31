import { copy } from "../../content/copy"

import "./SiteFooter.css"

/** Says in a sentence each which other services the page uses, and what for. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      {copy.footer.credits.map(({ text, name, url, ...credit }) => (
        <span data-only={"only" in credit ? credit.only : undefined} key={url}>
          {text}{" "}
          <a href={url} rel="noreferrer" target="_blank">
            {name}
            <span className="visually-hidden"> ({copy.connect.external})</span>
          </a>
          {". "}
        </span>
      ))}
    </footer>
  )
}
