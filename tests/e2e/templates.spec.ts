import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { FACES } from '../../src/render/fonts'
import { measure, PT_TO_MM, type FontName } from '../../src/render/measure'

const SHEETS = ['Clásica', 'Compacta', 'Moderna', 'Cuaderno']

for (const name of SHEETS) {
  test(`hoja ${name}: se elige, se ve bien y descarga su PDF`, async ({ page }) => {
    await page.goto('/#template')
    await expect(page.locator('fieldset').first()).toBeEnabled()
    await page.getByRole('radio', { name }).check()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])

    await page.evaluate(() => (window.location.hash = 'name'))
    await page.getByRole('textbox', { name: 'Nombre y apellidos' }).fill('Júlia Soler')
    await page.evaluate(() => (window.location.hash = 'summary'))
    await page
      .getByRole('textbox', { name: 'Tu perfil' })
      .fill('AV fi l·l señales y redes. '.repeat(9))
    const tab = page.getByRole('button', { name: 'Tu hoja' })
    if (await tab.isVisible()) await tab.click()

    const lines = await page
      .getByRole('region', { name: 'Tu hoja' })
      .locator('svg text.cv-text')
      .evaluateAll(async (nodes) => {
        await document.fonts.ready
        return (nodes as SVGTextElement[]).map((node) => ({
          text: node.textContent ?? '',
          family: node.getAttribute('font-family'),
          bold: !!node.getAttribute('font-weight'),
          italic: !!node.getAttribute('font-style'),
          size: Number(node.getAttribute('font-size')),
          width:
            node.getEndPositionOfChar(node.getNumberOfChars() - 1).x -
            node.getStartPositionOfChar(0).x,
        }))
      })
    expect(lines.length).toBeGreaterThan(2)
    for (const line of lines) {
      const font = (Object.keys(FACES) as FontName[]).find((key) => {
        const face = FACES[key]
        return (
          face.family === line.family && !!face.bold === line.bold && !!face.italic === line.italic
        )
      })!
      const expected = measure(line.text, font, line.size / PT_TO_MM)
      expect(Math.abs(line.width - expected), line.text).toBeLessThan(0.5)
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)

    const questions = page.getByRole('button', { name: 'Preguntas' })
    if (await questions.isVisible()) await questions.click()
    await page.evaluate(() => (window.location.hash = 'download'))
    const waiting = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar PDF' }).click()
    const path = await (await waiting).path()
    expect(readFileSync(path).subarray(0, 5).toString()).toBe('%PDF-')
  })
}
