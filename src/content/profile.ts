/** The same everywhere, and part of every address. */
const username = "powoftech"

export const profile = {
  name: "Phuong Dang",
  username,
  email: `phuong@${username}.me`,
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
  { name: "GitHub", url: `https://github.com/${username}` },
  { name: "GitLab", url: `https://gitlab.com/${username}` },
  { name: "LinkedIn", url: `https://linkedin.com/in/${username}` },
  { name: "X", url: `https://x.com/${username}` },
] as const
