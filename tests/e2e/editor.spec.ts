import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pdfText } from '../unit/pdfText'

const block = (page: Page, name: string) =>
  page.getByRole('button', { name: `Bloque ${name}`, exact: true })
const box = async (page: Page, name: string) => (await block(page, name).boundingBox())!
const sheetBox = async (page: Page) => (await page.locator('[data-page]').first().boundingBox())!

/** Un CV con dos apartados que se pueden poner uno al lado del otro. */
async function prepare(page: Page) {
  await page.goto('/#name')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  await page.getByRole('textbox', { name: 'Nombre y apellidos' }).fill('Júlia Soler')
  for (const [screen, field, value] of [
    ['s-skills', 'Grupo', 'Programación'],
    ['s-languages', 'Idioma', 'Francés'],
  ] as const) {
    await page.evaluate((s) => (window.location.hash = s), screen)
    await page.getByRole('button', { name: 'Añadir', exact: true }).click()
    await page.getByRole('textbox', { name: field }).fill(value)
  }
  const tab = page.getByRole('button', { name: 'Tu hoja' })
  if (await tab.isVisible()) await tab.click()
  await expect(block(page, 'Idiomas')).toBeVisible()
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 4 })
}

/** Deja el bloque a media hoja de ancho tirando de su borde derecho. */
async function halve(page: Page, name: string) {
  await block(page, name).click()
  const edge = (await page.locator('[data-edge=right]').boundingBox())!
  const sheet = await sheetBox(page)
  await drag(
    page,
    { x: edge.x + edge.width / 2, y: edge.y + edge.height / 2 },
    { x: sheet.x + sheet.width / 2, y: edge.y + edge.height / 2 },
  )
  await page.mouse.up()
  await page.getByRole('button', { name: 'Cerrar el panel' }).click()
}

test.describe('con ratón', () => {
  test.skip(({ isMobile, viewport }) => isMobile || viewport!.width < 1000, 'solo escritorio')

  test('tirar del borde cambia el ancho y arrastrar lo pone a la derecha, también en el PDF', async ({
    page,
  }) => {
    await prepare(page)
    const wide = await box(page, 'Habilidades')
    await halve(page, 'Habilidades')
    await halve(page, 'Idiomas')
    expect((await box(page, 'Habilidades')).width).toBeLessThan(wide.width * 0.6)

    const skills = await box(page, 'Habilidades')
    const languages = await box(page, 'Idiomas')
    const sheet = await sheetBox(page)
    const grab = { x: languages.x + 20, y: languages.y + 8 }
    await drag(page, grab, { x: sheet.x + sheet.width / 2 + 24, y: skills.y + 8 })

    // mientras se arrastra se ve dónde va a caer
    await expect(page.locator('[data-ghost]')).toBeVisible()
    await expect(page.locator('[data-guide=y]')).toHaveCount(1)
    await expect(page.locator('[data-guide=x]').first()).toBeAttached()
    await page.mouse.up()
    await expect(page.locator('[data-ghost]')).toHaveCount(0)

    const after = await box(page, 'Idiomas')
    expect(after.x).toBeGreaterThan(skills.x + skills.width - 1)
    expect(Math.abs(after.y - skills.y)).toBeLessThan(1)
    await expect(page.getByText(/filtros automáticos/)).toBeVisible()

    await page.evaluate(() => (window.location.hash = 'download'))
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descargar PDF' }).click(),
    ])
    const [text] = await pdfText(new Uint8Array(readFileSync(await download.path())))
    expect(text!.indexOf('Programación')).toBeLessThan(text!.indexOf('Francés'))

    // un arrastre es un solo paso de deshacer
    await page.getByRole('button', { name: 'Deshacer' }).click()
    expect((await box(page, 'Idiomas')).x).toBeCloseTo(languages.x, 0)
  })

  test('Escape cancela el arrastre', async ({ page }) => {
    await prepare(page)
    const before = await box(page, 'Idiomas')
    await drag(page, { x: before.x + 20, y: before.y + 8 }, { x: before.x + 20, y: before.y + 200 })
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect(await box(page, 'Idiomas')).toEqual(before)
    await expect(page.getByRole('button', { name: 'Volver a la hoja original' })).toHaveCount(0)
  })

  test('doble clic lleva a su pregunta y la hoja elegida no tiene infracciones', async ({
    page,
  }) => {
    await prepare(page)
    await block(page, 'Habilidades').dblclick()
    await expect(page.getByRole('heading', { level: 2 })).toHaveText('¿Qué sabes usar?')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])
  })
})

test.describe('con el dedo', () => {
  test.use({ hasTouch: true })
  test.skip(({ viewport }) => viewport!.width >= 1000, 'solo móvil')

  async function swipe(page: Page, from: { x: number; y: number }, dy: number) {
    const session = await page.context().newCDPSession(page)
    const touch = (type: string, y: number) =>
      session.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: type === 'touchEnd' ? [] : [{ x: from.x, y }],
      })
    await touch('touchStart', from.y)
    for (let i = 1; i <= 8; i++) await touch('touchMove', from.y + (dy * i) / 8)
    await touch('touchEnd', from.y + dy)
  }

  test('deslizar sobre un bloque no lo mueve', async ({ page }) => {
    await prepare(page)
    const before = await box(page, 'Idiomas')
    await swipe(page, { x: before.x + 40, y: before.y + 4 }, 120)
    expect(await box(page, 'Idiomas')).toEqual(before)
    await expect(page.getByRole('button', { name: 'Volver a la hoja original' })).toHaveCount(0)
  })

  test('arrastrar el asa sí lo mueve', async ({ page }) => {
    await prepare(page)
    await block(page, 'Idiomas').tap()
    await page.locator('[data-handle]').scrollIntoViewIfNeeded()
    const handle = (await page.locator('[data-handle]').boundingBox())!
    await swipe(page, { x: handle.x + 22, y: handle.y + 22 }, 120)
    await expect(page.getByRole('button', { name: 'Volver a la hoja original' })).toBeVisible()

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
