import type { AddressParts } from "../../lib/splitAround"

import "./Address.css"

/**
 * An address with the name in it standing out. What follows the name takes up no room, so addresses
 * aligned at their ends all have the name in the same place.
 */
export function Address({ before, word, after }: AddressParts) {
  return (
    <span className="address">
      <span className="address__rest">{before}</span>
      <span className="address__word">{word}</span>
      <span className="address__rest address__after">{after}</span>
    </span>
  )
}
