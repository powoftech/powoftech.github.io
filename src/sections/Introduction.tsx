import { profile } from "../content/profile"
import { usePreferences } from "../features/preferences/PreferenceContext"

export function Introduction() {
  const { messages } = usePreferences()
  const [firstName, lastName] = profile.name.split(" ")

  return (
    <section aria-labelledby="introduction-title" className="introduction page-shell">
      <h1 className="introduction__title" id="introduction-title">
        <span>{firstName}</span>
        <span className="introduction__surname">
          {lastName}
          <span aria-hidden="true" className="introduction__period">
            .
          </span>
        </span>
      </h1>
      <div className="introduction__details">
        <p className="introduction__identity">{messages.hero.identity}</p>
        <a className="primary-button" href={`mailto:${profile.email}`}>
          {messages.actions.email}
        </a>
      </div>
    </section>
  )
}
