import { mkdir } from "node:fs/promises"

import AxeBuilder from "@axe-core/playwright"
import { chromium } from "@playwright/test"
import type { Browser, Page } from "@playwright/test"

const baseURL = process.env.AUDIT_URL ?? "http://127.0.0.1:4173"
const browser = await chromium.launch({ headless: true })
let failed = false

function check(label: string, condition: boolean, details = "") {
  console.log(`${label}: ${condition ? "pass" : "fail"}${details ? ` (${details})` : ""}`)
  if (!condition) failed = true
}

async function auditAccessibility(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze()
  check(`a11y ${label}`, results.violations.length === 0, `${results.violations.length} violations`)
  for (const violation of results.violations) {
    console.error(`${violation.id}: ${violation.help}`)
    for (const node of violation.nodes)
      console.error(`  ${node.target.join(", ")}: ${node.failureSummary}`)
  }
}

async function auditClipboard(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  })
  const page = await context.newPage()
  await page.goto(baseURL, { waitUntil: "networkidle" })
  const copyButton = page.getByRole("button", { name: "Copy email", exact: true })
  await copyButton.click()
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  const success = await page.getByRole("status").textContent()
  check(
    "clipboard success",
    clipboard === "phuong@powoftech.me" && success === "Email address copied to clipboard.",
    clipboard,
  )

  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("Permission denied")) },
    })
  })
  await page.getByRole("button", { name: "Copy email", exact: true }).click()
  const failure = await page.getByRole("status").textContent()
  const emailLink = await page
    .locator("#connect")
    .getByRole("link", { name: "phuong@powoftech.me", exact: true })
    .getAttribute("href")
  check(
    "clipboard failure fallback",
    failure === "Could not copy the email address. Use the email link instead." &&
      emailLink === "mailto:phuong@powoftech.me" &&
      (await page.getByRole("button", { name: "Copy email", exact: true }).count()) === 1,
  )
  await auditAccessibility(page, "clipboard feedback")
  await context.close()
}

try {
  await mkdir("artifacts", { recursive: true })
  for (const width of [320, 375, 768, 1024, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    })
    const page = await context.newPage()
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.goto(baseURL, { waitUntil: "networkidle" })

    for (const locale of ["en", "vi"] as const) {
      await page.evaluate((language) => {
        localStorage.setItem("powoftech:locale", language)
        localStorage.setItem("powoftech:theme", "auto")
      }, locale)
      await page.reload({ waitUntil: "networkidle" })

      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme })
        await page.evaluate((theme) => {
          localStorage.setItem("powoftech:theme", theme)
        }, scheme)
        await page.reload({ waitUntil: "networkidle" })
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
        check(`viewport ${width}px ${locale} ${scheme}`, !overflow, `overflow=${overflow}`)
        const emailOverflow = await page.locator(".connect-row__email").evaluate((element) => {
          const bounds = element.getBoundingClientRect()
          return bounds.left < 0 || bounds.right > innerWidth
        })
        check(`email row ${width}px ${locale}`, !emailOverflow)
        if (locale === "vi" && scheme === "light" && width === 320) {
          await page.screenshot({ path: "artifacts/mobile-narrow-vi.png", fullPage: true })
        }

        if (locale === "en" && scheme === "light") {
          const links = await page.locator("#connect .social-link").count()
          const emailActions = await page
            .getByRole("link", { name: "Email me", exact: true })
            .count()
          const copyActions = await page
            .getByRole("button", { name: "Copy email", exact: true })
            .count()
          const handles = await page.locator("#connect .social-link__handle").evaluateAll((items) =>
            items.every((item) => {
              const style = getComputedStyle(item)
              const bounds = item.getBoundingClientRect()
              return style.display !== "none" && bounds.width > 0 && bounds.height > 0
            }),
          )
          check(
            "connect content",
            links === 4 && emailActions === 1 && copyActions === 1 && handles,
            `links=${links}, email=${emailActions}, copy=${copyActions}, handles=${handles}`,
          )
          const navigation = await page.locator(".site-nav a").allTextContents()
          check("simplified navigation", navigation.join(",") === "Connect", navigation.join(","))
        }

        if (locale === "en" && scheme === "light" && width === 375) {
          await page.screenshot({ path: "artifacts/mobile-light.png", fullPage: true })
        }
        if (locale === "en" && scheme === "light" && width === 1440) {
          await page.screenshot({ path: "artifacts/desktop-light.png", fullPage: true })
        }
        if (locale === "vi" && scheme === "dark" && width === 1440) {
          await page.getByRole("button", { name: "Tiếng Việt", exact: true }).click()
          await page.getByRole("button", { name: "Tối", exact: true }).click()
          await page.reload({ waitUntil: "networkidle" })
          const persisted = await page.evaluate(() => ({
            language: document.documentElement.lang,
            theme: document.documentElement.dataset.theme,
          }))
          check(
            "preference persistence",
            persisted.language === "vi" && persisted.theme === "dark",
            JSON.stringify(persisted),
          )
          await page.evaluate(() => {
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          })
          await page.screenshot({ path: "artifacts/desktop-dark-vi.png", fullPage: true })
        }

        await auditAccessibility(page, `${width}px ${locale} ${scheme}`)
      }
    }
    check(`runtime ${width}px`, errors.length === 0, errors.join("; "))
    await context.close()
  }

  await auditClipboard(browser)

  const noScriptContext = await browser.newContext({ javaScriptEnabled: false })
  const noScriptPage = await noScriptContext.newPage()
  await noScriptPage.goto(baseURL, { waitUntil: "load" })
  const noScriptLinks = await noScriptPage.locator(".no-script a").count()
  const noScriptText = await noScriptPage.locator(".no-script").textContent()
  check(
    "no JavaScript fallback",
    noScriptLinks === 5 && noScriptText?.includes("Phuong Dang.") === true,
    `links=${noScriptLinks}`,
  )
  const fallbackMarkup = await noScriptPage
    .locator(".no-script")
    .evaluate((element) => element.outerHTML)
  const fallbackStyles = await noScriptPage
    .locator('link[rel="stylesheet"]')
    .evaluateAll(async (links) =>
      Promise.all(links.map(async (link) => (await fetch((link as HTMLLinkElement).href)).text())),
    )
  await noScriptContext.close()

  const fallbackContext = await browser.newContext({ viewport: { width: 375, height: 900 } })
  const fallbackPage = await fallbackContext.newPage()
  await fallbackPage.setContent(
    `<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Phuong Dang — @powoftech</title><style>${fallbackStyles.join("\n")}</style></head><body>${fallbackMarkup}</body></html>`,
  )
  await auditAccessibility(fallbackPage, "no JavaScript")
  await fallbackContext.close()
} finally {
  await browser.close()
}

if (failed) process.exitCode = 1
