import { expect, test } from '@playwright/test'
import { ADMIN_SESSION, submitLogin } from './login'

test('log in as the seeded admin', async ({ page }) => {
  await page.goto('/login')
  await submitLogin(page)
  await expect(page).toHaveURL(/\/encode$/)
  await page.context().storageState({ path: ADMIN_SESSION })
})
