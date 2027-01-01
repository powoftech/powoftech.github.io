import type { CSSProperties } from "react"

/** How much larger the drop of glass shows what is under it. */
const ZOOM = 1.8
/** The nearest that the middle of the drop comes to the sides, where only the dot goes all the way. */
const MARGIN = "1.5rem"

const percent = (share: number, unit: string) => `${(share * 100).toFixed(3)}${unit}`

/**
 * Where the parts of the marker are, for a place on the line of the day from 0 to 1 either way, as
 * finished styles for the container around it.
 *
 * CSS could work all of this out from two custom properties. But while time runs these styles change
 * for every frame, and custom properties would make each one about an eighth more work.
 */
export function placesAt(x: number, y: number) {
  const [across, down] = [percent(x, "cqw"), percent(y, "cqh")]
  const inside = `clamp(${MARGIN}, ${across}, 100cqw - ${MARGIN})`
  return {
    dot: { translate: `${across} ${down}` },
    drop: { translate: `${inside} ${down}` },
    /** A larger copy of everything. From the middle of the drop, it goes the other way. */
    lens: {
      height: percent(ZOOM, "cqh"),
      translate: `calc(${-ZOOM} * ${inside}) ${percent(-ZOOM * y, "cqh")}`,
      width: percent(ZOOM, "cqw"),
    },
    label: { translate: `clamp(0.25rem, ${across} - 50%, 100cqw - 100% - 0.25rem)` },
    /** Both lines have their gap in the middle of something twice as large, which moves along. */
    line: { backgroundPositionY: percent(y - 1, "cqh"), translate: across },
    path: { maskPosition: `calc(${inside} - 100cqw) ${percent(y - 1, "cqh")}` },
  } satisfies Record<string, CSSProperties>
}

export type Places = ReturnType<typeof placesAt>
