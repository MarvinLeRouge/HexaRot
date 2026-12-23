import type { Page } from '@playwright/test'

/** Session saved by auth.setup.ts, so that tests don't log in one by one (5 logins per minute). */
export const ADMIN_SESSION = 'test-results/.auth/admin.json'

/** Fills and submits the login form of the current page. */
export async function submitLogin(page: Page, password = process.env.SEED_ADMIN_PASSWORD ?? ''): Promise<void> {
  await page.getByLabel('Email').fill(process.env.SEED_ADMIN_EMAIL ?? '')
  await page.getByLabel('Password').fill(password)
  await page.locator('form').getByRole('button', { name: 'Log in' }).click()
}
