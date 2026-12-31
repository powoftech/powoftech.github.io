/** Every fixed string on the page. Sentences about the sky live in features/sky/describe.ts. */
export const copy = {
  nav: {
    skip: "Skip to contact links",
    backToTop: "back to top",
  },
  sky: {
    home: "I’m in",
    visitor: "You’re near",
    now: "now",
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
    name: "Your name",
    send: "Send by email",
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
  copyMessage: {
    question: "No mail app?",
    action: "Copy message",
    label: "No mail app? Copy message",
    copied: "Copied",
    retry: "Try again",
    copiedStatus: "Message copied.",
    failedStatus: "The browser blocked copying. Select the message and copy it instead.",
  },
  footer: {
    credits: [
      { text: "Weather from", name: "Open-Meteo", url: "https://open-meteo.com/" },
      {
        text: "Your city was guessed from your IP address by",
        name: "GeoJS",
        url: "https://www.geojs.io/",
      },
    ],
  },
} as const
