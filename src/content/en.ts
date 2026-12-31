export const en = {
  meta: {
    title: "Phuong Dang — @powoftech",
    description:
      "The personal website of Phuong Dang, also known as @powoftech, based in Ho Chi Minh City, Vietnam. Find social links or get in touch by email.",
  },
  a11y: {
    skip: "Skip to content",
    mainNavigation: "Main navigation",
    preferences: "Site preferences",
    language: "Language",
    theme: "Color theme",
    home: "Phuong Dang — home",
    external: "opens in a new tab",
    connectLinks: "Email and social profiles",
    copySuccess: "Email address copied to clipboard.",
    copyError: "Could not copy the email address. Use the email link instead.",
  },
  nav: {
    connect: "Connect",
  },
  hero: {
    identity: "@powoftech · Ho Chi Minh City, Vietnam",
  },
  actions: {
    email: "Email me",
    copy: "Copy",
    copyEmail: "Copy email",
    copied: "Copied",
    tryAgain: "Try again",
  },
  connect: {
    title: "Connect.",
    emailLabel: "Email",
  },
  footer: {
    copyright: "© {year} Phuong Dang",
    backToTop: "Back to top",
  },
  languages: {
    en: "English",
    vi: "Tiếng Việt",
  },
  themes: {
    auto: "Auto",
    light: "Light",
    dark: "Dark",
  },
} as const

export type Messages = {
  [Section in keyof typeof en]: {
    [Key in keyof (typeof en)[Section]]: string
  }
}
