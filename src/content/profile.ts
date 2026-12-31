export const profile = {
  name: "Phuong Dang",
  handle: "@powoftech",
  email: "phuong@powoftech.me",
} as const

export const socialLinks = [
  {
    id: "github",
    name: "GitHub",
    handle: "@powoftech",
    url: "https://github.com/powoftech",
    icon: "github",
  },
  {
    id: "gitlab",
    name: "GitLab",
    handle: "@powoftech",
    url: "https://gitlab.com/powoftech",
    icon: "gitlab",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    handle: "in/powoftech",
    url: "https://linkedin.com/in/powoftech",
    icon: "linkedin",
  },
  {
    id: "x",
    name: "X / Twitter",
    handle: "@powoftech",
    url: "https://x.com/powoftech",
    icon: "x",
  },
] as const

export type SocialLink = (typeof socialLinks)[number]
export type SocialIcon = SocialLink["icon"]
