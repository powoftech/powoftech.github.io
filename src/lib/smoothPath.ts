type Point = readonly [x: number, y: number]

const between = (value: number, first: number, second: number) =>
  Math.min(Math.max(first, second), Math.max(Math.min(first, second), value))

/**
 * An SVG path that runs smoothly through all the points, from left to right. Between two points it
 * never goes higher or lower than either of them, so a line that stays at zero looks like zero.
 */
export function smoothPath(points: readonly Point[]): string {
  const round = (value: number) => Number(value.toFixed(2))
  const slope = (index: number) => {
    const [from, to] = [
      points[Math.max(0, index - 1)]!,
      points[Math.min(points.length - 1, index + 1)]!,
    ]
    return (to[1] - from[1]) / (to[0] - from[0])
  }
  const curves = points.slice(1).map(([x, y], index) => {
    const [startX, startY] = points[index]!
    const third = (x - startX) / 3
    const first = between(startY + slope(index) * third, startY, y)
    const second = between(y - slope(index + 1) * third, startY, y)
    return `C${[startX + third, first, x - third, second, x, y].map(round).join(" ")}`
  })
  return `M${points[0]!.map(round).join(" ")}${curves.join("")}`
}
