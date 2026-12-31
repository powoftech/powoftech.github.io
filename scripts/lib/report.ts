import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"

const totals = { passed: 0, failed: 0 }

/** Counts a check, and says what went wrong if it failed. */
export function check(label: string, condition: boolean, details = "") {
  if (condition) totals.passed++
  else {
    totals.failed++
    console.error(`FAIL ${label}${details ? `: ${details}` : ""}`)
  }
}

export const results = (): Readonly<typeof totals> => totals

export async function auditAccessibility(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze()
  const details = violations.flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id} at ${node.target.join(" ")}`),
  )
  check(`accessibility, ${label}`, violations.length === 0, details.join("; "))
}
