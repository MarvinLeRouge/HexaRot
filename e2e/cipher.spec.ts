import { expect, test } from '@playwright/test'
import { ADMIN_SESSION } from './login'

test.use({ storageState: ADMIN_SESSION })

for (const format of ['PNG', 'SVG']) {
  test(`a message encoded to ${format} is decoded back with its key`, async ({ page }, testInfo) => {
    await page.goto('/encode')
    await page.getByLabel('Message', { exact: true }).fill('Hello world 2026')
    await page.getByRole('button', { name: 'Encode', exact: true }).click()

    const result = page.getByRole('region', { name: 'Encode result' })
    const key = await result.locator('code').innerText()
    const downloadStarted = page.waitForEvent('download')
    await result.getByRole('button', { name: `Download ${format}` }).click()
    const download = await downloadStarted
    const cryptogram = testInfo.outputPath(download.suggestedFilename())
    await download.saveAs(cryptogram)

    await page.goto('/decode')
    await page.locator('input[type="file"]').setInputFiles(cryptogram)
    await page.getByLabel('HexaRot key').fill(key)
    await page.getByRole('button', { name: 'Decode', exact: true }).click()

    // The random cases that fill up the grid are decoded too, after the message
    await expect(page.getByLabel('Decoded message', { exact: true })).toHaveText(/^HELLO WORLD 2026/)
  })
}
