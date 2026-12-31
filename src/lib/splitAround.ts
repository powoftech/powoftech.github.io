export interface AddressParts {
  before: string
  word: string
  after: string
}

/** Splits an address around the last place a word appears in it. Without the word, all comes before. */
export function splitAround(address: string, word: string): AddressParts {
  const start = address.lastIndexOf(word)
  if (start === -1) return { before: address, word: "", after: "" }
  return { before: address.slice(0, start), word, after: address.slice(start + word.length) }
}

/** A link's address the way people write it, without the "https://" or "mailto:". */
export const readableAddress = (url: string) => url.replace(/^(?:https:\/\/|mailto:)/, "")
