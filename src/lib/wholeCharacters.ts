/** Half of an emoji, left behind where a text was cut off. It can't be sent anywhere. */
const brokenHalves = /[\uD800-\uDFFF]/gu

export const wholeCharacters = (text: string) => text.replace(brokenHalves, "")
