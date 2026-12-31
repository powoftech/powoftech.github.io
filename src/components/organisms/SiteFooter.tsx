import { copy } from "../../content/copy"

import "./SiteFooter.css"

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>{copy.footer.copyright}</p>
      <a href={copy.footer.weatherUrl} rel="noreferrer" target="_blank">
        {copy.footer.weatherCredit}
        <span className="visually-hidden"> ({copy.connect.external})</span>
      </a>
    </footer>
  )
}
