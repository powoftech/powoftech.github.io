import "./SkipLink.css"

interface SkipLinkProps {
  href: string
  label: string
}

/** Lets keyboard users jump past the sky. Only shows while it has focus. */
export function SkipLink({ href, label }: SkipLinkProps) {
  return (
    <a className="skip-link" href={href}>
      {label}
    </a>
  )
}
