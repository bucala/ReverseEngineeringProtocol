import { expect, test } from '@playwright/test'

test('no page is wider than the phone', async ({ page }) => {
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  for (const path of ['/dashboard', '/companies', '/settings']) {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
    expect(await overflow(), path).toBeLessThanOrEqual(0)
  }
  await page.goto('/projects/new')
  for (let step = 1; step <= 9; step++) {
    await expect(page.getByLabel(`Krok ${step} z 9`)).toBeVisible()
    expect(await overflow(), `step ${step}`).toBeLessThanOrEqual(0)
    if (step < 9) await page.getByRole('button', { name: 'Ďalej' }).click()
  }
  await page.getByRole('tab', { name: 'Protokol zo skenovania' }).click()
  await page.getByRole('button', { name: 'Vytvoriť protokol' }).click()
  await page.getByRole('button', { name: 'Pridať rozmer' }).click()
  await expect(page.getByLabel('Rozmer / prvok 1')).toBeVisible()
  expect(await overflow(), 'scan report').toBeLessThanOrEqual(0)
})
