import { copy } from "../../content/copy"

import "./SiteFooter.css"

const { copyright, credits } = copy.footer

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>{copyright}</p>
      <ul className="site-footer__credits">
        {credits.map(({ text, url }) => (
          <li key={url}>
            <a href={url} rel="noreferrer" target="_blank">
              {text}
              <span className="visually-hidden"> ({copy.connect.external})</span>
            </a>
          </li>
        ))}
      </ul>
    </footer>
  )
}
