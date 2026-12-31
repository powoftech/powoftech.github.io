import type { ReactNode } from "react"

interface PreferenceOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  title?: string
}

interface PreferenceControlProps<T extends string> {
  id: string
  label: string
  value: T
  options: readonly PreferenceOption<T>[]
  onChange: (value: T) => void
}

export function PreferenceControl<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: PreferenceControlProps<T>) {
  return (
    <div className="preference-control">
      <span className="preference-control__label" id={id}>
        {label}
      </span>
      <div aria-labelledby={id} className="preference-control__options" role="group">
        {options.map((option) => (
          <button
            aria-pressed={option.value === value}
            className="preference-control__option"
            key={option.value}
            onClick={() => onChange(option.value)}
            title={option.title}
            type="button"
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
