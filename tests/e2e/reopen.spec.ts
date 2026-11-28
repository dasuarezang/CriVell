import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

const nameField = (page: Page) => page.getByRole('textbox', { name: 'Nombre y apellidos' })

async function write(page: Page, screen: string, label: string, value: string) {
  await page.evaluate((hash) => (window.location.hash = hash), screen)
  await page.getByRole('textbox', { name: label }).fill(value)
}

async function download(page: Page, company = false) {
  await page.evaluate(() => (window.location.hash = 'download'))
  if (company) {
    await page.getByRole('radio', { name: 'Enviar a una empresa' }).check()
    await page.getByRole('checkbox', { name: 'Incluir datos para editar' }).check()
  }
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar PDF' }).click(),
  ])
  return { name: file.suggestedFilename(), buffer: readFileSync(await file.path()) }
}

/** Suelta un archivo en la página, como al arrastrarlo desde el escritorio. */
async function drop(page: Page, buffer: Buffer, name: string) {
  const dataTransfer = await page.evaluateHandle(
    ([data, fileName]) => {
      const bytes = Uint8Array.from(atob(data!), (c) => c.charCodeAt(0))
      const transfer = new DataTransfer()
      transfer.items.add(new File([bytes], fileName!))
      return transfer
    },
    [buffer.toString('base64'), name],
  )
  await page.dispatchEvent('main', 'dragover', { dataTransfer })
  await page.dispatchEvent('main', 'drop', { dataTransfer })
}

test('descargar, empezar de cero y volver a abrir el mismo CV', async ({
  page,
  browser,
  baseURL,
}) => {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!/^(data|blob):/.test(url) && new URL(url).origin !== baseURL) foreign.push(url)
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/#name')
  await write(page, 'name', 'Nombre y apellidos', 'Júlia Soler')
  await write(page, 'summary', 'Tu perfil', 'Me gusta documentar.')
  await page.evaluate(() => (window.location.hash = 'download'))
  await check(page)
  const mine = await download(page)
  expect(mine.name).toBe('CV - Júlia Soler (editable).pdf')

  // otro navegador, sin nada guardado
  const context = await browser.newContext({ locale: 'es-ES', baseURL })
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('button', { name: 'Abrir un CV que ya tengo' })).toBeVisible()
  await check(other)
  await other
    .getByTestId('open-cv')
    .setInputFiles({ name: mine.name, mimeType: 'application/pdf', buffer: mine.buffer })
  await expect(nameField(other)).toHaveValue('Júlia Soler')
  await expect(other.getByText('CV abierto.')).toBeVisible()
  await other.reload()
  await expect(nameField(other)).toHaveValue('Júlia Soler')

  // soltándolo encima de otro CV: pregunta antes y se puede deshacer
  await write(other, 'name', 'Nombre y apellidos', 'Pau Mir')
  await drop(other, mine.buffer, mine.name)
  await expect(other.getByRole('alertdialog')).toBeVisible()
  await check(other)
  await other.getByRole('button', { name: 'Abrir y sustituir' }).click()
  await expect(nameField(other)).toHaveValue('Júlia Soler')
  await other.getByRole('button', { name: 'Deshacer' }).click()
  await expect(nameField(other)).toHaveValue('Pau Mir')

  await drop(other, Buffer.from('no soy un CV'), 'notas.txt')
  await expect(other.getByRole('alert')).toContainText('no es un CV de CriVell')
  await check(other)
  expect(other.url()).toContain('#name')
  await context.close()
  expect(foreign).toEqual([])
  expect(errors).toEqual([])
})

test('la copia de seguridad y la versión para empresa se vuelven a abrir', async ({ page }) => {
  await page.goto('/#name')
  await write(page, 'name', 'Nombre y apellidos', 'Júlia Soler')
  await write(page, 'summary', 'Tu perfil', 'SECRETO que voy a ocultar')
  await page.evaluate(() => (window.location.hash = 'sections'))
  await page.getByRole('checkbox', { name: 'Perfil' }).uncheck()
  await page.evaluate(() => (window.location.hash = 'download'))
  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Guardar una copia de seguridad' }).click(),
  ])
  expect(backup.suggestedFilename()).toBe('CV - Júlia Soler.crivell.json')
  expect(readFileSync(await backup.path(), 'utf8')).toContain('SECRETO')

  const company = await download(page, true)
  expect(company.name).toBe('CV - Júlia Soler.pdf')

  await write(page, 'name', 'Nombre y apellidos', 'Otra persona')
  await drop(page, company.buffer, company.name)
  await page.getByRole('button', { name: 'Abrir y sustituir' }).click()
  await expect(nameField(page)).toHaveValue('Júlia Soler')
  await page.evaluate(() => (window.location.hash = 'summary'))
  await expect(page.getByRole('textbox', { name: 'Tu perfil' })).toHaveValue('')
})
