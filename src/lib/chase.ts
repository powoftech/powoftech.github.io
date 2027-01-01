/** How quickly each link follows the one before it, per second. */
const SPEED = 5
const LINKS = 4

/**
 * Goes from one number to another with a soft start and a soft landing, even if the target changes on
 * the way: every link of a chain follows the one before it, and the last one is where it has got to.
 * Takes the seconds since the last step. Null once everything is within `close` of the target.
 */
export function createChase(from: number, close: number) {
  let chain = Array.from({ length: LINKS }, () => from)
  return (target: number, elapsed: number): number | null => {
    const share = 1 - Math.exp(-elapsed * SPEED)
    let ahead = target
    chain = chain.map((link) => (ahead = link + (ahead - link) * share))
    return chain.every((link) => Math.abs(target - link) < close) ? null : ahead
  }
}
