/** Every fixed string on the page. Sentences about the sky live in features/sky/describe.ts. */
export const copy = {
  nav: {
    skip: "Skip to contact links",
    backToTop: "back to top",
  },
  sky: {
    home: "I’m in",
    visitor: "You’re near",
    yesterday: "Yesterday in",
    tomorrow: "Tomorrow in",
    now: "now",
    back: "back to now",
    unknown: "–",
  },
  connect: {
    title: "Connect",
    show: "Go to contact links",
    email: "Email",
    external: "opens in a new tab",
    toPostcard: "Turn into a postcard",
    toAddresses: "Back to the addresses",
  },
  postcard: {
    label: "Your message",
    hint: "Write something",
    hintFrom: "Write something from",
    to: "To",
    from: "From",
    name: "Your name (optional)",
    replyTo: "Reply to",
    address: "Your email (optional)",
    send: "Send postcard",
    sending: "Sending…",
    another: "Write another",
    again: "Try again",
    sent: "Sent to",
    failed: "Not sent.",
    byEmail: "Send by email",
    wrongAddress: "Check your email address.",
    subject: "A postcard from your website",
    subjectFrom: "A postcard from",
    room: "left",
  },
  copyEmail: {
    action: "Copy",
    label: "Copy email address",
    copied: "Copied",
    retry: "Try again",
    copiedStatus: "Email address copied.",
    failedStatus: "The browser blocked copying. Select the address and copy it instead.",
  },
  footer: {
    and: "and",
    /** Kept short, because on a small phone they share the screen with the contacts. */
    credits: [
      {
        text: "Weather from",
        sources: [
          { name: "Open-Meteo", url: "https://open-meteo.com/" },
          { name: "Copernicus", url: "https://atmosphere.copernicus.eu/" },
        ],
      },
      {
        text: "City guessed from your IP address by",
        sources: [{ name: "GeoJS", url: "https://www.geojs.io/" }],
      },
      {
        text: "Postcards are sent through",
        sources: [{ name: "Formspree", url: "https://formspree.io/" }],
        only: "postcard",
      },
    ],
  },
} as const
