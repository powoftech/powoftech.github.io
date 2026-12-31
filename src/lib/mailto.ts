interface Mail {
  subject: string
  body: string
}

/** Half of an emoji, left behind where a text was cut off. It can't be put in a link. */
const brokenHalves = /[\uD800-\uDFFF]/gu

/** A link that opens the visitor's mail app with a message ready to send. */
export function mailto(address: string, { subject, body }: Mail): string {
  const encode = (text: string) => encodeURIComponent(text.replace(brokenHalves, ""))
  // Mail wants both characters for a line break. RFC 6068, section 5.
  return `mailto:${address}?subject=${encode(subject)}&body=${encode(body.replace(/\r?\n/g, "\r\n"))}`
}
