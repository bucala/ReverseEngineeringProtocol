import { expect, type Page } from '@playwright/test'

export async function newProject(page: Page, title: string) {
  await page.goto('/projects/new')
  await page.waitForURL(/\/projects\/(?!new)/)
  await page.getByLabel('Názov projektu').fill(title)
}

export const goToStep = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: false }).filter({ has: page.locator('.MuiStepLabel-label') }).click()

export const saved = (page: Page) => expect(page.getByRole('status').first()).toContainText('Uložené')

export async function menuAction(page: Page, name: string | RegExp) {
  await page.getByRole('button', { name: 'Ďalšie akcie' }).click()
  await page.getByRole('menuitem', { name }).click()
}

/** Opens the printed document without the system print dialog. */
export async function openPdf(page: Page) {
  await page.context().addInitScript(() => { window.print = () => {} })
  const [doc] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('button', { name: 'Generovať protokol (PDF)' }).click(),
  ])
  await doc.waitForSelector('.header')
  return doc
}
