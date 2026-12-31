;(() => {
  let theme = "auto"
  try {
    const saved = localStorage.getItem("powoftech:theme")
    if (saved === "light" || saved === "dark" || saved === "auto") theme = saved
  } catch {}
  const resolved =
    theme === "auto"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme
  document.documentElement.dataset.themePreference = theme
  document.documentElement.dataset.theme = resolved
  document.documentElement.style.colorScheme = resolved
  document.querySelector('meta[name="theme-color"]').content =
    resolved === "dark" ? "#000000" : "#f5f5f7"
})()
