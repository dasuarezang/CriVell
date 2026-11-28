import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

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
  const controls = await page.locator('button, input').count()
  expect(controls).toBe(7)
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
