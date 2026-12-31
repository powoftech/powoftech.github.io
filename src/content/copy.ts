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
    credits: [
      { text: "Weather data by Open-Meteo.com", url: "https://open-meteo.com/" },
      { text: "Your city guessed from your IP address by GeoJS", url: "https://www.geojs.io/" },
    ],
  },
} as const
