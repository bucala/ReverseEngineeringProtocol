import { expect, test } from '@playwright/test'
import { goToStep, menuAction, newProject, openPdf, saved } from './helpers'

test('project and photos survive a reload', async ({ page }) => {
  await newProject(page, 'Turbína')
  await goToStep(page, 'Špecifikácia objektu')
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 3000
    c.height = 2000
    c.getContext('2d')!.fillRect(0, 0, 3000, 2000)
    return c.toDataURL().split(',')[1]
  })
  await page.locator('input[type=file]').first().setInputFiles(
    [1, 2].map((n) => ({ name: `foto${n}.png`, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })))
  await expect(page.locator('img[alt^="foto"]')).toHaveCount(2)
  await saved(page)
  await page.reload()
  await expect(page.getByLabel('Názov projektu')).toHaveValue('Turbína')
  await goToStep(page, 'Špecifikácia objektu')
  await expect(page.locator('img[alt^="foto"]')).toHaveCount(2)
})

test('an earlier version can be restored', async ({ page }) => {
  await newProject(page, 'Prvý')
  await page.getByRole('button', { name: 'Uložiť verziu' }).click()
  await page.getByLabel('Názov projektu').fill('Druhý')
  await menuAction(page, 'História')
  await page.getByRole('button', { name: 'Obnoviť' }).first().click()
  await page.getByRole('dialog').last().getByRole('button').last().click()
  await expect(page.getByLabel('Názov projektu')).toHaveValue('Prvý')
})

test('encrypted export and import as a copy', async ({ page }, info) => {
  await newProject(page, 'Export')
  await saved(page)
  await menuAction(page, /Exportovať/)
  for (const i of [0, 1]) await page.locator('input[type=password]').nth(i).fill('heslo1234')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportovať', exact: true }).click(),
  ])
  const file = info.outputPath('x.reproj')
  await download.saveAs(file)

  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Importovať' }).click()
  const dialog = page.getByRole('dialog').first()
  await dialog.locator('input[type=file]').setInputFiles(file)
  await dialog.locator('input[type=password]').fill('zle')
  await dialog.getByRole('button', { name: 'Importovať' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Nesprávne heslo')
  await dialog.locator('input[type=password]').fill('heslo1234')
  await dialog.getByRole('button', { name: 'Importovať' }).click()
  await page.getByRole('button', { name: 'Importovať ako kópiu' }).click()
  await expect(page.getByLabel('Názov projektu')).toHaveValue('Export (kópia)')
})

test('search, duplicate and delete on the dashboard', async ({ page }) => {
  await newProject(page, 'Čerpadlo')
  await saved(page)
  await page.goto('/dashboard')
  const rows = page.getByRole('button', { name: /^Akcie:/ })
  await rows.click()
  await page.getByRole('menuitem', { name: 'Duplikovať' }).click()
  await expect(rows).toHaveCount(2)
  await page.getByLabel(/Hľadať/).fill('cerpadlo kopia')
  await expect(rows).toHaveCount(1)
  await rows.click()
  await page.getByRole('menuitem', { name: 'Vymazať projekt' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Vymazať' }).click()
  await page.getByLabel(/Hľadať/).fill('')
  await expect(rows).toHaveCount(1)
})

test('PDF uses the manual hours, VAT and watermark', async ({ page }) => {
  await newProject(page, 'Cena')
  await goToStep(page, 'Kalkulácia času')
  await page.getByRole('button', { name: /Manuálny/ }).click()
  await page.getByLabel('Skenovanie', { exact: true }).fill('20')
  await page.getByLabel('CAD spracovanie', { exact: true }).fill('40')
  await page.getByLabel('DPH (%)').fill('23')
  await goToStep(page, 'Kontrola a schválenie')
  await page.getByLabel('Vodoznak v PDF').fill('NÁVRH')
  const doc = await openPdf(page)
  await expect(doc.locator('.gantt-table')).toContainText('60.0 h')
  await expect(doc.locator('.cost-highlight').last()).toContainText(/5\s006,10\s€/)
  await expect(doc.locator('.watermark')).toHaveText('NÁVRH')
})

test('signing locks the content until the signatures are removed', async ({ page }) => {
  await newProject(page, 'Podpis')
  await page.getByRole('button', { name: 'Podpísať protokol' }).click()
  const save = page.getByRole('button', { name: 'Uložiť podpisy' })
  await expect(save).toBeDisabled()
  const box = (await page.locator('canvas').first().boundingBox())!
  await page.mouse.move(box.x + 50, box.y + 50)
  await page.mouse.down()
  await page.mouse.move(box.x + 200, box.y + 90, { steps: 8 })
  await page.mouse.up()
  await save.click()
  await expect(page.getByLabel('Názov projektu')).toBeDisabled()
  await page.getByRole('button', { name: 'Zrušiť podpisy' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Potvrdiť' }).click()
  await expect(page.getByLabel('Názov projektu')).toBeEnabled()
})

test('a failed AI estimate is reported and changes nothing', async ({ page }) => {
  await page.route('https://api.anthropic.com/**', (r) => r.fulfill({
    status: r.request().method() === 'OPTIONS' ? 200 : 401,
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    contentType: 'application/json',
    body: '{"type":"error","error":{"type":"authentication_error","message":"invalid"}}',
  }))
  await page.goto('/settings')
  await page.getByLabel('Anthropic API Key').fill('sk-test')
  await page.getByLabel(/Zapamätať/).check()
  await newProject(page, 'AI')
  await goToStep(page, 'Kalkulácia času')
  await page.getByRole('button', { name: /Manuálny/ }).click()
  await page.getByLabel('Skenovanie', { exact: true }).fill('99')
  await page.getByRole('button', { name: 'AI odhad' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('API kľúč')
  await page.getByRole('dialog').getByRole('button', { name: 'Zrušiť' }).click()
  await expect(page.getByLabel('Skenovanie', { exact: true })).toHaveValue('99')
})

test('nothing is loaded from other servers', async ({ page, baseURL }) => {
  const external: string[] = []
  page.on('request', (r) => { if (/^http/.test(r.url()) && !r.url().startsWith(baseURL!)) external.push(r.url()) })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect(external).toEqual([])
})
