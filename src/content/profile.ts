export const profile = {
  name: "Phuong Dang",
  handle: "@powoftech",
  email: "phuong@powoftech.me",
  location: {
    city: "Ho Chi Minh City",
    country: "Vietnam",
    latitude: 10.7769,
    longitude: 106.7009,
    timeZone: "Asia/Ho_Chi_Minh",
    // Vietnam has no daylight saving time, so the offset is constant.
    utcOffsetMinutes: 420,
  },
} as const

export const socialLinks = [
  {
    id: "github",
    name: "GitHub",
    handle: "powoftech",
    url: "https://github.com/powoftech",
    icon: "github",
  },
  {
    id: "gitlab",
    name: "GitLab",
    handle: "powoftech",
    url: "https://gitlab.com/powoftech",
    icon: "gitlab",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    handle: "powoftech",
    url: "https://linkedin.com/in/powoftech",
    icon: "linkedin",
  },
  {
    id: "x",
    name: "X",
    handle: "powoftech",
    url: "https://x.com/powoftech",
    icon: "x",
  },
] as const

export type SocialLink = (typeof socialLinks)[number]
