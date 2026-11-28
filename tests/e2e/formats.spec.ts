import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

async function write(page: Page, sheet: string) {
  await page.goto('/#template')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  await page.getByRole('radio', { name: sheet }).check()
  await page.evaluate(() => (window.location.hash = 'name'))
  await page.getByRole('textbox', { name: 'Nombre y apellidos' }).fill('Júlia Soler')
  await page.evaluate(() => (window.location.hash = 'download'))
}

for (const [sheet, button, end, start] of [
  ['Compacta', 'Descargar en Word', '.docx', 'PK'],
  ['Clásica', 'Descargar .tex', '.tex', '% !TeX'],
] as const) {
  test(`hoja ${sheet}: descarga ${end} y se vuelve a abrir`, async ({ page, browser, baseURL }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await write(page, sheet)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])

    const waiting = page.waitForEvent('download')
    await page.getByRole('button', { name: button }).click()
    const download = await waiting
    expect(download.suggestedFilename()).toBe(`CV - Júlia Soler (editable)${end}`)
    const buffer = readFileSync(await download.path())
    expect(buffer.subarray(0, start.length).toString()).toBe(start)

    const context = await browser.newContext({ locale: 'es-ES', baseURL })
    const other = await context.newPage()
    await other.goto('/#template')
    await other
      .getByTestId('open-cv')
      .setInputFiles({ name: `cv${end}`, mimeType: 'application/octet-stream', buffer })
    await expect(other.getByRole('textbox', { name: 'Nombre y apellidos' })).toHaveValue(
      'Júlia Soler',
    )
    await context.close()
    expect(errors).toEqual([])
  })
}

test('Overleaf pregunta antes y no envía nada hasta que se acepta', async ({ page }) => {
  const sent: string[] = []
  // nada sale de verdad: la petición se contesta aquí
  await page.context().route('https://www.overleaf.com/**', (route) => {
    sent.push(route.request().postData() ?? '')
    return route.fulfill({ contentType: 'text/html', body: 'recibido' })
  })
  await write(page, 'Clásica')
  await page.getByRole('button', { name: 'Abrir en Overleaf' }).click()
  await expect(page.getByText(/se enviará a overleaf\.com/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
  expect(sent).toEqual([])

  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Enviar a Overleaf' }).click()
  await expect((await popup).getByText('recibido')).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(sent[0]).toContain('encoded_snip=')
})
