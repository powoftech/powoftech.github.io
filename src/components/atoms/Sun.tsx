import "./Sun.css"

/**
 * The sun, setting behind the horizon at the bottom of the box around it, with `--rings` rings of
 * light. Placed by CSS alone.
 */
export function Sun() {
  return (
    <>
      <span className="sun-light">
        <span className="sun-glow" />
      </span>
      <span className="sun-halo">
        <span className="sun-rings" />
      </span>
      <span className="sun-window">
        <span className="sun" />
      </span>
    </>
  )
}
