/** Every fixed string on the page. Sentences about the sky live in features/sky/describe.ts. */
export const copy = {
  nav: {
    skip: "Skip to contact links",
    backToTop: "back to top",
  },
  sky: {
    scrubber: "Time of day",
    hint: "Drag the sun to see today’s sky",
    now: "Now",
    backToNow: "Back to now",
    visitor: "You",
  },
  connect: {
    title: "Connect",
    show: "Go to contact links",
    email: "Email",
    external: "opens in a new tab",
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
    copyright: "© Phuong Dang",
    weatherCredit: "Weather data by Open-Meteo.com",
    weatherUrl: "https://open-meteo.com/",
  },
} as const
