import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** En pantallas estrechas se ve una cosa cada vez. */
async function showSheet(page: Page) {
  const tab = page.getByRole('button', { name: 'Tu hoja', exact: true })
  if (await tab.isVisible()) await tab.click()
}

async function open(page: Page) {
  await page.goto('/#name')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  await page.getByRole('textbox', { name: 'Nombre y apellidos' }).fill('Júlia Soler')
  await showSheet(page)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Añadir a la hoja' })
const category = (page: Page, name: string) => bar(page).getByRole('button', { name }).click()

test('decorar la hoja: pegatina, dibujo, fondo y probar', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await open(page)

  await category(page, 'Pegatinas')
  await page.getByRole('button', { name: 'Estrella', exact: true }).click()
  const piece = page.getByRole('button', { name: 'Pieza Estrella' })
  await expect(piece).toBeVisible()

  // se arrastra y queda donde se suelta
  const before = (await piece.boundingBox())!
  await piece.hover()
  await page.mouse.down()
  await page.mouse.move(before.x + before.width / 2 - 40, before.y + before.height / 2 + 30, {
    steps: 6,
  })
  await page.mouse.up()
  const after = (await piece.boundingBox())!
  expect(after.x).toBeLessThan(before.x - 20)

  await category(page, 'Dibujo')
  await page.getByRole('button', { name: 'Boli' }).click()
  const surface = page.getByTestId('surface-0')
  await surface.evaluate((el) => el.closest('[data-page]')!.scrollIntoView())
  const box = (await surface.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.1)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.14, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Pieza Dibujo' })).toBeAttached()
  await page.getByRole('button', { name: 'Terminar' }).click()

  await category(page, 'Fondo')
  await page.getByRole('button', { name: 'Papel envejecido' }).click()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(sideways).toBeLessThanOrEqual(0)
  await page.screenshot({ path: info.outputPath('editor.png'), fullPage: true })

  await page.getByRole('button', { name: 'Probar' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const inside = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
  expect(inside.violations).toEqual([])
  await page.screenshot({ path: info.outputPath('probar.png') })
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  // sigue ahí al recargar
  await page.reload()
  await showSheet(page)
  await expect(page.getByRole('button', { name: 'Pieza Estrella' })).toBeAttached()
  expect(errors).toEqual([])
})

test('la pieza recién puesta se ve por encima de sus opciones', async ({ page }) => {
  await open(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await category(page, 'Pegatinas')
  await page.getByRole('button', { name: 'Estrella', exact: true }).click()
  const piece = page.getByRole('button', { name: 'Pieza Estrella' })
  await expect(piece).toBeFocused()
  await page.waitForTimeout(500)
  const [box, tray] = [await piece.boundingBox(), await page.getByTestId('tray').boundingBox()]
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(tray!.y)
})
