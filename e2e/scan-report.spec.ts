import { expect, test } from '@playwright/test'
import { newProject, openPdf, saved } from './helpers'

test('scan report: fill in, evaluate, print, sign and reload', async ({ page }, info) => {
  await newProject(page, 'Turbína')
  await page.getByRole('tab', { name: 'Protokol zo skenovania' }).click()
  await page.getByRole('button', { name: 'Vytvoriť protokol' }).click()
  await page.getByLabel('Skener (typ)').fill('ATOS Q')
  await page.getByLabel('Výrobné číslo skenera').fill('SN-42')
  await page.getByLabel('Číslo kalibračného listu').fill('KL-7')
  await page.getByLabel('Kalibrácia platná do').fill('2020-01-01')
  await page.getByLabel('Operátor').fill('Eva Nová')
  await page.getByLabel('Teplota').pressSequentially('-5.5')
  await expect(page.getByText('Kalibrácia bola v deň skenovania neplatná.')).toBeVisible()
  await page.getByLabel('Kalibrácia platná do').fill('2099-01-01')

  await page.getByRole('button', { name: 'Vložiť z tabuľky' }).click()
  await page.getByLabel('Riadky z Excelu alebo CSV').fill('Ø otvor A\t20\t20,03\t0,05\t-0,05\nDĺžka\t120\t120,31\t0,2')
  await page.getByRole('dialog').getByRole('button', { name: 'Pridať' }).click()
  await page.getByRole('button', { name: 'Pridať rozmer' }).click()
  await page.getByLabel('Rozmer / prvok 3').fill('Hrúbka')
  await page.getByLabel('Menovitý: Hrúbka').fill('5')
  await page.getByLabel('Nameraný: Hrúbka').fill('4.98')
  await page.getByLabel('Horná odch.: Hrúbka').fill('0')
  await page.getByLabel('Dolná odch.: Hrúbka').pressSequentially('-0.05')
  await expect(page.getByText('Vyhovuje: 2 · Nevyhovuje: 1 · Nevyhodnotené: 0')).toBeVisible()

  const map = await page.screenshot()
  await page.locator('input[type=file][accept]').setInputFiles({ name: 'mapa.png', mimeType: 'image/png', buffer: map })
  await expect(page.locator('img[alt="mapa.png"]')).toBeVisible()
  await page.getByTestId('scan-files').setInputFiles({ name: 'sken.stl', mimeType: 'model/stl', buffer: Buffer.from('abc') })
  await expect(page.getByText('SHA-256: ba7816bf8f01cfea…')).toBeVisible()

  await expect(page.getByRole('button', { name: 'Podpísať protokol' })).toBeDisabled()
  await page.getByRole('combobox', { name: 'Výsledok skenovania' }).click()
  await page.getByRole('option', { name: 'Vyhovuje', exact: true }).click()
  await expect(page.getByText(/niektoré rozmery sú mimo tolerancie/)).toBeVisible()
  await page.getByRole('combobox', { name: 'Výsledok skenovania' }).click()
  await page.getByRole('option', { name: 'Vyhovuje s výhradami' }).click()
  await page.getByLabel('Výhrady a poznámky k záveru').fill('Dĺžka mimo tolerancie, zákazník súhlasí.')

  await page.getByRole('button', { name: 'Podpísať protokol' }).click()
  const box = (await page.locator('canvas').first().boundingBox())!
  await page.mouse.move(box.x + 50, box.y + 50)
  await page.mouse.down()
  await page.mouse.move(box.x + 200, box.y + 90, { steps: 8 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Uložiť podpisy' }).click()
  await expect(page.getByText('Protokol je podpísaný a uzamknutý.')).toBeVisible()
  await saved(page)

  await page.reload()
  await expect(page.locator('img[alt="mapa.png"]')).toBeVisible()
  await expect(page.getByLabel('Teplota')).toHaveValue('-5.5')

  const doc = await openPdf(page)
  await expect(doc.locator('h1')).toHaveText('Protokol zo skenovania')
  await expect(doc.locator('.measurements tbody tr').nth(1)).toContainText('+0,31')
  await expect(doc.locator('.measurements tbody tr:not(.total-row) .status-nok')).toHaveCount(1)
  await expect(doc.locator('.result')).toHaveText('Vyhovuje s výhradami')
  await expect(doc.locator('.map-cell img')).toHaveCount(1)
  await expect(doc.locator('body')).not.toContainText('scan.')
  await doc.pdf({ path: info.outputPath('scan.pdf'), preferCSSPageSize: true, printBackground: true })
  await page.screenshot({ path: info.outputPath('page.png'), fullPage: true })

  // The scope of work is a different document and stays editable.
  await page.getByRole('tab', { name: 'Rozsah prác' }).click()
  await expect(page.getByLabel('Názov projektu')).toBeEnabled()
})
