const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Calls `onStep` with an eased value from 0 to 1 on every frame. Returns a way to cancel. */
export function tween(duration: number, onStep: (progress: number) => void): () => void {
  const start = performance.now()
  let request = requestAnimationFrame(function step(time) {
    const progress = Math.min(1, Math.max(0, (time - start) / duration))
    onStep(easeInOut(progress))
    if (progress < 1) request = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(request)
}
