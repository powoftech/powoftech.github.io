import { wholeCharacters } from "./wholeCharacters"

interface Mail {
  subject: string
  body: string
}

/** A link that opens the visitor's mail app with a message ready to send. */
export function mailto(address: string, { subject, body }: Mail): string {
  const encode = (text: string) => encodeURIComponent(wholeCharacters(text))
  // Mail wants both characters for a line break. RFC 6068, section 5.
  return `mailto:${address}?subject=${encode(subject)}&body=${encode(body.replace(/\r?\n/g, "\r\n"))}`
}
