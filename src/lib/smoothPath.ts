export type Point = readonly [x: number, y: number]

const between = (value: number, first: number, second: number) =>
  Math.min(Math.max(first, second), Math.max(Math.min(first, second), value))

/**
 * The curve from the point before `index` to that point: where it starts, the heights of the two
 * handles that bend it, a third of the way from either end, and where it ends. It never goes higher
 * or lower than its ends, so a line that stays at zero looks like zero.
 */
function curveTo(points: readonly Point[], index: number) {
  const slope = (at: number) => {
    const [from, to] = [points[Math.max(0, at - 1)]!, points[Math.min(points.length - 1, at + 1)]!]
    return (to[1] - from[1]) / (to[0] - from[0])
  }
  const [start, end] = [points[index - 1]!, points[index]!]
  const third = (end[0] - start[0]) / 3
  const first = between(start[1] + slope(index - 1) * third, start[1], end[1])
  const second = between(end[1] - slope(index) * third, start[1], end[1])
  return { start, first, second, end, third }
}

/** An SVG path that runs smoothly through all the points, from left to right. */
export function smoothPath(points: readonly Point[]): string {
  const round = (value: number) => Number(value.toFixed(2))
  const curves = points.slice(1).map((_, index) => {
    const { start, first, second, end, third } = curveTo(points, index + 1)
    return `C${[start[0] + third, first, end[0] - third, second, ...end].map(round).join(" ")}`
  })
  return `M${points[0]!.map(round).join(" ")}${curves.join("")}`
}

/** How high the same path is at a place along the way. Its ends go on for places beyond them. */
export function heightOnPath(points: readonly Point[], x: number): number {
  const ahead = points.findIndex(([at], index) => index > 0 && x <= at)
  const { start, first, second, end } = curveTo(points, ahead < 0 ? points.length - 1 : ahead)
  const to = between((x - start[0]) / (end[0] - start[0]), 0, 1)
  const from = 1 - to
  return from ** 3 * start[1] + 3 * from * to * (from * first + to * second) + to ** 3 * end[1]
}
