import { profile } from "../../content/profile"
import { usePreferences } from "../../features/preferences/PreferenceContext"

export function SiteHeader() {
  const { messages } = usePreferences()

  return (
    <header className="site-header page-shell" id="top">
      <a className="brand" href="#top" title={messages.a11y.home}>
        {profile.name}
      </a>
      <nav aria-label={messages.a11y.mainNavigation} className="site-nav">
        <a href="#connect">{messages.nav.connect}</a>
      </nav>
    </header>
  )
}
