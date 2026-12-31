import { copy } from "../../content/copy"

import "./SiteFooter.css"

/** Says in a sentence each where the weather and the visitor's city come from. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      {copy.footer.credits.map(({ text, name, url }) => (
        <span key={url}>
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
