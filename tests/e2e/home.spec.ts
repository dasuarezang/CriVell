import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { measure, PT_TO_MM, type FontName } from '../../src/render/measure'

const LANGUAGES = ['Castellano', 'Català', 'English']
const SCREENS = [
  'template',
  'start',
  'name',
  'contact',
  'links',
  'summary',
  'photo',
  'sections',
  's-skills',
  'download',
]

const nameField = (page: Page) => page.getByRole('textbox', { name: 'Nombre y apellidos' })
const sheet = (page: Page) => page.getByRole('region', { name: 'Tu hoja' })
const projects = (page: Page) => page.getByRole('checkbox', { name: 'Proyectos' })

async function open(page: Page, screen = 'name') {
  await page.goto(`/#${screen}`)
  await expect(page.locator('fieldset').first()).toBeEnabled()
}

/** En móvil la hoja está en la otra pestaña. */
async function showSheet(page: Page) {
  const tab = page.getByRole('button', { name: 'Tu hoja' })
  if (await tab.isVisible()) await tab.click()
}

for (const language of LANGUAGES) {
  test(`${language}: sin infracciones de accesibilidad ni scroll lateral`, async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: language }).click()
    await page.getByRole('textbox').fill('Maria-Antònia Fernández-Casademunt Puigdellívol')

    for (const screen of SCREENS) {
      await page.evaluate((s) => (window.location.hash = s), screen)
      await expect(page).toHaveURL(new RegExp(`#${screen}$`))
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations, screen).toEqual([])
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, screen).toBeLessThanOrEqual(0)
    }
  })
}

test('no pide nada a otros servidores y las fuentes cargan', async ({ page, baseURL }) => {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && new URL(url).origin !== baseURL) foreign.push(url)
  })
  await open(page)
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
  await open(page, 'sections')
  const stroke = page.locator('.pencil-stroke').first()
  await expect(stroke).toHaveCSS('stroke-dashoffset', '0px')
  await expect(stroke).toHaveCSS('transition-property', 'none')
  await page.getByRole('checkbox').first().uncheck()
  await expect(stroke).toHaveCSS('stroke-dashoffset', '40px')
})

test('cada control tiene foco visible al usar el teclado', async ({ page }) => {
  await open(page, 'contact')
  let seen = 0
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    const focused = page.locator(':focus')
    // al pasar del último control, el foco sale de la página
    if ((await focused.count()) === 0) break
    await expect(focused).toHaveCSS('outline-style', 'solid')
    await expect(focused).toHaveCSS('outline-width', '3px')
    seen += 1
  }
  expect(seen).toBeGreaterThanOrEqual(9)
})

test('recuerda el idioma al recargar', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Català' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca')
  await expect(page.getByRole('textbox', { name: 'Nom i cognoms' })).toBeVisible()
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
  await open(page, 'sections')
  const systemText = await page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.color = 'CanvasText'
    document.body.append(probe)
    return getComputedStyle(probe).color
  })
  await expect(page.locator('.pencil-stroke').first()).toHaveCSS('stroke', systemText)
})

test('recargar justo después de escribir no pierde nada', async ({ page }) => {
  await open(page, 'sections')
  await projects(page).uncheck()
  await page.evaluate(() => (window.location.hash = 'name'))
  await nameField(page).fill('Júlia Soler')
  await page.reload()
  await expect(nameField(page)).toHaveValue('Júlia Soler')
  await page.evaluate(() => (window.location.hash = 'sections'))
  await expect(projects(page)).not.toBeChecked()
})

test('con el guardado bloqueado se puede escribir y avisa', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error('bloqueado')
    }
  })
  await open(page)
  await nameField(page).fill('Pau')
  await showSheet(page)
  await expect(sheet(page)).toContainText('Pau')
  const tab = page.getByRole('button', { name: 'Preguntas' })
  if (await tab.isVisible()) await tab.click()
  await expect(page.getByRole('status')).toContainText('no deja guardar')
})

test('lo escrito en una pestaña aparece en la otra', async ({ page, context }) => {
  await open(page)
  const other = await context.newPage()
  await open(other)
  await nameField(page).fill('Júlia Soler')
  await expect(nameField(other)).toHaveValue('Júlia Soler')
})

test('dos pestañas editando a la vez conservan los dos cambios', async ({ page, context }) => {
  await open(page)
  const other = await context.newPage()
  await open(other, 'sections')
  await Promise.all([nameField(page).fill('Anna'), projects(other).uncheck()])
  await expect(nameField(page)).toHaveValue('Anna')
  await expect(projects(other)).not.toBeChecked()
  await page.reload()
  await expect(nameField(page)).toHaveValue('Anna')
  await page.evaluate(() => (window.location.hash = 'sections'))
  await expect(projects(page)).not.toBeChecked()
})

test('el botón atrás del navegador vuelve a la pregunta anterior', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Trabajo o busco trabajo' }).click()
  await nameField(page).fill('Pau')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 2 })).toContainText('bajo tu nombre')
  await page.goBack()
  await expect(nameField(page)).toHaveValue('Pau')
})

test('en la hoja cada línea mide lo mismo que en el PDF', async ({ page }) => {
  await open(page, 'summary')
  await page
    .getByRole('textbox', { name: 'Tu perfil' })
    .fill('AV fi l·l Júlia Puigdellívol: señales, redes y electrónica. '.repeat(6))
  await showSheet(page)
  const lines = await page.locator('svg text.cv-text').evaluateAll(async (nodes) => {
    await document.fonts.ready
    return (nodes as SVGTextElement[]).map((node) => ({
      text: node.textContent ?? '',
      font: node.getAttribute('font-weight')
        ? 'bold'
        : node.getAttribute('font-style')
          ? 'italic'
          : 'regular',
      family: node.getAttribute('font-family'),
      size: Number(node.getAttribute('font-size')),
      // de donde empieza la primera letra a donde acaba la última: lo que se ve de verdad
      width:
        node.getEndPositionOfChar(node.getNumberOfChars() - 1).x - node.getStartPositionOfChar(0).x,
    }))
  })
  expect(lines.length).toBeGreaterThan(3)
  for (const line of lines) {
    const expected = measure(line.text, line.font as FontName, line.size / PT_TO_MM)
    expect(Math.abs(line.width - expected), line.text).toBeLessThan(0.5)
  }
})

test('descarga el CV en PDF con el nombre de la persona', async ({ page }) => {
  await open(page)
  await nameField(page).fill('Júlia Soler')
  await page.evaluate(() => (window.location.hash = 'download'))
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar PDF' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('CV - Júlia Soler (editable).pdf')
  const bytes = readFileSync(await download.path())
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF')
  expect(bytes.length).toBeGreaterThan(10_000)
})

test('si el PDF no se puede crear avisa y deja volver a intentarlo', async ({ page }) => {
  await open(page)
  // sin nada escrito el PDF sale en blanco y no necesita ninguna letra
  await nameField(page).fill('Pau')
  await page.evaluate(() => (window.location.hash = 'download'))
  await page.route('**/fonts/*.otf', (route) => route.abort())
  const button = page.getByRole('button', { name: 'Descargar PDF' })
  await button.click()
  await expect(page.getByRole('alert')).toContainText('No se ha podido crear el PDF')
  await page.unroute('**/fonts/*.otf')
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
  expect(download.suggestedFilename()).toBe('CV - Pau (editable).pdf')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
