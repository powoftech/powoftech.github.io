import "./SheetHandle.css"

interface SheetHandleProps {
  href: string
  label: string
}

/** The small bar on the top edge of a sheet. The whole edge can be pressed to bring the sheet up. */
export function SheetHandle({ href, label }: SheetHandleProps) {
  return (
    <a aria-label={label} className="sheet-handle" href={href}>
      <span className="sheet-handle__bar" />
    </a>
  )
}
