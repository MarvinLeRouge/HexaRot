import { expect, test } from '@playwright/test'
import { ADMIN_SESSION } from './login'

test.use({ storageState: ADMIN_SESSION })

test('a generated key is parsed back to the same parameters', async ({ page }) => {
  await page.goto('/key')
  await page.getByLabel('Pivot block size').fill('7')
  await page.getByLabel('Reading order').selectOption('SPIRAL-IN')
  await page.getByLabel('Number of rotations').fill('4')
  await page.getByLabel('Number of rotations').press('Tab')
  await page.getByLabel('Rotation 1 of 4').selectOption('90°')
  await page.getByLabel('Rotation 2 of 4').selectOption('0°')
  await page.getByLabel('Rotation 3 of 4').selectOption('270°')
  await page.getByLabel('Rotation 4 of 4').selectOption('180°')
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  const key = await page.getByRole('region', { name: 'Generated key' }).locator('code').innerText()

  await page.getByLabel('HexaRot key').fill(key)
  await page.getByRole('button', { name: 'Parse', exact: true }).click()

  await expect(page.getByRole('region', { name: 'Parsed key parameters' }).locator('dd')).toHaveText([
    '7',
    '90°, 0°, 270°, 180°',
    'Spiral, from the top-left corner to the centre (clockwise)',
  ])
})
