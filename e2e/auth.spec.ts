import { expect, test } from '@playwright/test'
import { submitLogin } from './login'

test('a visitor is sent to the login page, then back to the page they asked for', async ({ page }) => {
  await page.goto('/decode')
  await expect(page).toHaveURL(/\/login\?redirect=/)

  await submitLogin(page)

  await expect(page).toHaveURL(/\/decode$/)
  await expect(page.getByRole('heading', { name: 'Decode a cryptogram' })).toBeVisible()
})

test('a wrong password is rejected', async ({ page }) => {
  await page.goto('/login')

  await submitLogin(page, 'not-the-password')

  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.')
  await expect(page).toHaveURL(/\/login$/)
})
