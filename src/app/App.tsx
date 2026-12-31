import { SiteFooter } from "../components/layout/SiteFooter"
import { SiteHeader } from "../components/layout/SiteHeader"
import { usePreferences } from "../features/preferences/PreferenceContext"
import { Connect } from "../sections/Connect"
import { Introduction } from "../sections/Introduction"

export function App() {
  const { messages } = usePreferences()

  return (
    <>
      <a className="skip-link" href="#main-content">
        {messages.a11y.skip}
      </a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <Introduction />
        <Connect />
      </main>
      <SiteFooter />
    </>
  )
}
