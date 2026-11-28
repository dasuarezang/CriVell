import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { measure, PT_TO_MM, type FontName } from '../../src/render/measure'

const LANGUAGES = ['Castellano', 'Català', 'English']

for (const language of LANGUAGES) {
  test(`${language}: sin infracciones de accesibilidad ni scroll lateral`, async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: language }).click()
    await page.getByRole('textbox').fill('Maria-Antònia Fernández-Casademunt Puigdellívol')

    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations).toEqual([])

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('no pide nada a otros servidores y las fuentes cargan', async ({ page, baseURL }) => {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && new URL(url).origin !== baseURL) foreign.push(url)
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)
  })
  expect(foreign).toEqual([])
  expect(fonts.join()).toContain('Caveat')
  expect(fonts.join()).toContain('Atkinson Hyperlegible Next')
})

test('con movimiento reducido el check se ve completo y sin animación', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const stroke = page.locator('.pencil-stroke').first()
  await expect(stroke).toHaveCSS('stroke-dashoffset', '0px')
  await expect(stroke).toHaveCSS('transition-property', 'none')
  await page.getByRole('checkbox').first().uncheck()
  await expect(stroke).toHaveCSS('stroke-dashoffset', '40px')
})

test('cada control tiene foco visible al usar el teclado', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('textbox')).toBeEnabled()
  const controls = await page.locator('button:not(:disabled), input:not(:disabled)').count()
  expect(controls).toBe(9)
  for (let i = 0; i < controls; i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    await expect(focused).toHaveCSS('outline-style', 'solid')
    await expect(focused).toHaveCSS('outline-width', '3px')
  }
})

test('recuerda el idioma al recargar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Català' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca')
  await expect(page.getByRole('textbox', { name: 'Com et dius?' })).toBeVisible()
})

test('carga igual con el almacenamiento bloqueado', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('bloqueado')
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'CriVell' })).toBeVisible()
})

test('en alto contraste el check usa el color del texto del sistema', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  await page.goto('/')
  const systemText = await page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.color = 'CanvasText'
    document.body.append(probe)
    return getComputedStyle(probe).color
  })
  await expect(page.locator('.pencil-stroke').first()).toHaveCSS('stroke', systemText)
})

test('recargar justo después de escribir no pierde nada', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: 'Proyectos' }).uncheck()
  await page.getByRole('textbox').fill('Júlia Soler')
  await page.reload()
  await expect(page.getByRole('textbox')).toHaveValue('Júlia Soler')
  await expect(page.getByRole('checkbox', { name: 'Proyectos' })).not.toBeChecked()
})

test('con el guardado bloqueado se puede escribir y avisa', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('bloqueado')
    }
  })
  await page.goto('/')
  await page.getByRole('textbox').fill('Pau')
  await expect(page.getByRole('region', { name: 'Tu hoja' })).toContainText('Pau')
  await expect(page.getByRole('status')).toContainText('no deja guardar')
})

test('lo escrito en una pestaña aparece en la otra', async ({ page, context }) => {
  await page.goto('/')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('textbox')).toBeEnabled()
  await page.getByRole('textbox').fill('Júlia Soler')
  await expect(other.getByRole('textbox')).toHaveValue('Júlia Soler')
})

test('dos pestañas editando a la vez conservan los dos cambios', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('textbox')).toBeEnabled()
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('textbox')).toBeEnabled()
  await Promise.all([
    page.getByRole('textbox').fill('Anna'),
    other.getByRole('checkbox', { name: 'Proyectos' }).uncheck(),
  ])
  for (const tab of [page, other]) {
    await expect(tab.getByRole('textbox')).toHaveValue('Anna')
    await expect(tab.getByRole('checkbox', { name: 'Proyectos' })).not.toBeChecked()
  }
  await page.reload()
  await expect(page.getByRole('textbox')).toHaveValue('Anna')
  await expect(page.getByRole('checkbox', { name: 'Proyectos' })).not.toBeChecked()
})

test('en la hoja cada línea mide lo mismo que en el PDF', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('checkbox', { name: 'Ver una hoja de ejemplo' }).check()
  const lines = await page.locator('svg text.cv-text').evaluateAll(async (nodes) => {
    await document.fonts.ready
    return (nodes as SVGTextElement[]).map((node) => ({
      text: node.textContent ?? '',
      font: node.getAttribute('font-weight')
        ? 'bold'
        : node.getAttribute('font-style')
          ? 'italic'
          : 'regular',
      size: Number(node.getAttribute('font-size')),
      width: node.getComputedTextLength(),
    }))
  })
  expect(lines.length).toBeGreaterThan(20)
  for (const line of lines) {
    const expected = measure(line.text, line.font as FontName, line.size / PT_TO_MM)
    expect(Math.abs(line.width - expected), line.text).toBeLessThan(0.5)
  }
})

test('descarga el CV en PDF con el nombre de la persona', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('textbox').fill('Júlia Soler')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar PDF' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('CV - Júlia Soler.pdf')
  const bytes = readFileSync(await download.path())
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF')
  expect(bytes.length).toBeGreaterThan(10_000)
})

test('si el PDF no se puede crear avisa y deja volver a intentarlo', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('textbox')).toBeEnabled()
  await page.route('**/fonts/*.otf', (route) => route.abort())
  const button = page.getByRole('button', { name: 'Descargar PDF' })
  await button.click()
  await expect(page.getByRole('alert')).toContainText('No se ha podido crear el PDF')
  await page.unroute('**/fonts/*.otf')
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
  expect(download.suggestedFilename()).toBe('CV.pdf')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
