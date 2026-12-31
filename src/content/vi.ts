import type { Messages } from "./en"

export const vi = {
  meta: {
    title: "Phuong Dang — @powoftech",
    description:
      "Trang web cá nhân của Phuong Dang, còn được biết đến với @powoftech, đang sống tại Thành phố Hồ Chí Minh, Việt Nam. Xem các liên kết mạng xã hội hoặc liên hệ qua email.",
  },
  a11y: {
    skip: "Chuyển đến nội dung",
    mainNavigation: "Điều hướng chính",
    preferences: "Tùy chọn trang web",
    language: "Ngôn ngữ",
    theme: "Giao diện màu",
    home: "Phuong Dang — trang chủ",
    external: "mở trong thẻ mới",
    connectLinks: "Email và hồ sơ mạng xã hội",
    copySuccess: "Đã sao chép địa chỉ email vào bộ nhớ tạm.",
    copyError: "Không thể sao chép địa chỉ email. Hãy sử dụng liên kết email.",
  },
  nav: {
    connect: "Kết nối",
  },
  hero: {
    identity: "@powoftech · Thành phố Hồ Chí Minh, Việt Nam",
  },
  actions: {
    email: "Gửi email",
    copy: "Sao chép",
    copyEmail: "Sao chép email",
    copied: "Đã chép",
    tryAgain: "Thử lại",
  },
  connect: {
    title: "Kết nối.",
    emailLabel: "Email",
  },
  footer: {
    copyright: "© {year} Phuong Dang",
    backToTop: "Về đầu trang",
  },
  languages: {
    en: "English",
    vi: "Tiếng Việt",
  },
  themes: {
    auto: "Tự động",
    light: "Sáng",
    dark: "Tối",
  },
} as const satisfies Messages
