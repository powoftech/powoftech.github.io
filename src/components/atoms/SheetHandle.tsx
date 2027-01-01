import "./SheetHandle.css"

interface SheetHandleProps {
  href: string
  label: string
  /** Whether the sheet is up. The handle then turns into its title. */
  raised: boolean
  title: string
  glide?: string
}

/**
 * The small bar on the top edge of a sheet. The whole edge can be pressed to bring the sheet up.
 * Once it is up, the bar grows into a button with the title on it, which leads back.
 */
export function SheetHandle({ href, label, raised, title, glide }: SheetHandleProps) {
  return (
    <a
      aria-label={label}
      className="sheet-handle"
      data-glide={glide}
      data-raised={raised || undefined}
      href={href}
    >
      <span className="sheet-handle__grip">
        <span className="sheet-handle__title">{title}</span>
      </span>
    </a>
  )
}
