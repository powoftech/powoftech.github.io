import { Fragment } from "react"

import { copy } from "../../content/copy"

import "./SiteFooter.css"

/** Says in a sentence each which other services the page uses, and what for. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      {copy.footer.credits.map(({ text, sources, ...credit }) => (
        <span data-only={"only" in credit ? credit.only : undefined} key={text}>
          {text}{" "}
          {sources.map(({ name, url }, index) => (
            <Fragment key={name}>
              {index > 0 && ` ${copy.footer.and} `}
              <a href={url} rel="noreferrer" target="_blank">
                {name}
                <span className="visually-hidden"> ({copy.connect.external})</span>
              </a>
            </Fragment>
          ))}
          {". "}
        </span>
      ))}
    </footer>
  )
}
