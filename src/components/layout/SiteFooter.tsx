import { usePreferences } from "../../features/preferences/PreferenceContext"
import { SitePreferences } from "../preferences/SitePreferences"

export function SiteFooter() {
  const { messages } = usePreferences()
  const year = 2026

  return (
    <footer className="site-footer">
      <div className="site-footer__inner page-shell">
        <SitePreferences />
        <div className="site-footer__bottom">
          <p>{messages.footer.copyright.replace("{year}", String(year))}</p>
          <a href="#top">{messages.footer.backToTop}</a>
        </div>
      </div>
    </footer>
  )
}
