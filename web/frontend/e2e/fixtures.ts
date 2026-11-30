import { expect, test as base } from '@playwright/test'

export const test = base.extend({
  page: async ({ page }, use) => {
    // Third-party Google Fonts may be unreachable in CI/local test environments;
    // exercise app behavior using the configured CSS fallback fonts instead.
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort())
    await use(page)
  },
})

export { expect }
