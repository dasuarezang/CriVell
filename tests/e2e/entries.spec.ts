import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

/** Avanza con el tabulador hasta el control pedido, como quien no usa ratón. */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((node) => node === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  throw new Error(`no se llega con el teclado a ${target}`)
}

async function press(page: Page, target: Locator) {
  await tabTo(page, target)
  await page.keyboard.press('Enter')
}

async function write(page: Page, target: Locator, text: string) {
  await tabTo(page, target)
  await page.keyboard.type(text)
}

test('un CV con dos experiencias y su descarga, solo con teclado', async ({ page }) => {
  await page.goto('/#name')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const heading = page.getByRole('heading', { level: 2 })

  await write(page, field('Nombre y apellidos'), 'Pau Ferrer')
  await press(page, page.getByText('Todas las preguntas'))
  await press(page, button('Experiencia'))
  await expect(heading).toContainText('trabajado')

  for (const [company, role] of [
    ['Panadería Sol', 'Dependiente'],
    ['Taller Mar', 'Aprendiz'],
  ] as const) {
    await press(page, button('Añadir'))
    await write(page, field('Organización').last(), company)
    await write(page, field('Cargo'), role)
    await write(page, field('Qué hiciste 1'), 'Atendí al público')
  }

  // cada paso espera a que se anuncie, como haría quien usa lector de pantalla
  const announced = page.locator('[id^=DndLiveRegion]')
  await tabTo(page, button('Mover Taller Mar'))
  await page.keyboard.press('Space')
  await expect(announced).toContainText('posición 2 de 2')
  // dnd-kit empieza a escuchar las flechas un instante después de coger el elemento
  await expect(async () => {
    await page.keyboard.press('ArrowUp')
    await expect(announced).toContainText('posición 1 de 2', { timeout: 500 })
  }).toPass()
  await page.keyboard.press('Space')
  await expect(announced).toContainText('se queda en la posición 1')
  const names = page.getByRole('list', { name: 'Experiencia' }).locator('li > div > span')
  await expect(names).toHaveText(['Taller Mar', 'Panadería Sol'])

  for (let i = 0; i < 8 && !(await button('Descargar PDF').isVisible()); i++)
    await press(page, button('Siguiente'))
  await tabTo(page, button('Descargar PDF'))
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.keyboard.press('Enter'),
  ])
  expect(download.suggestedFilename()).toBe('CV - Pau Ferrer (editable).pdf')
  expect(readFileSync(await download.path()).length).toBeGreaterThan(10_000)
})

for (const language of ['Castellano', 'Català', 'English']) {
  test(`${language}: una entrada abierta es accesible y cabe en la pantalla`, async ({ page }) => {
    await page.goto('/#sections')
    await expect(page.locator('fieldset').first()).toBeEnabled()
    await page.getByRole('button', { name: language }).click()
    await page.getByText(/Todas las preguntas|Totes les preguntes|All questions/).click()
    await page.getByRole('button', { name: /^(Experiencia|Experiència|Experience)$/ }).click()
    await page.getByRole('button', { name: /^(Añadir|Afegir|Add)$/ }).click()
    await page.locator('details summary').last().click()

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
