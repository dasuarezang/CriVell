import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pdfText } from '../unit/pdfText'

async function check(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations, screen).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, screen).toBeLessThanOrEqual(0)
}

test('de la primera pregunta al PDF, sin pedir nada fuera', async ({ page, baseURL }) => {
  test.slow()
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!/^(data|blob):/.test(url) && new URL(url).origin !== baseURL) foreign.push(url)
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))

  const heading = page.getByRole('heading', { level: 2 })
  const field = (name: string) => page.getByRole('textbox', { name, exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const next = async () => {
    await check(page, await heading.innerText())
    await button('Siguiente').click()
  }
  const entry = async (values: [string, string][]) => {
    await button('Añadir').click()
    for (const [name, value] of values) await field(name).fill(value)
    await next()
  }

  await page.goto('/')
  await expect(heading).toContainText('Qué hoja quieres')
  await check(page, 'hoja')
  await button('Siguiente').click()
  await expect(heading).toContainText('A qué te dedicas')
  await check(page, 'inicio')
  await button('Trabajo o busco trabajo').click()
  await field('Nombre y apellidos').fill('Júlia Soler')
  await next()
  await field('Una línea').fill('Técnica de redes')
  await next()
  await field('Correo').fill('julia@ejemplo.com')
  await field('Ciudad').fill('Girona')
  await next()
  await button('Añadir un enlace').click()
  await field('Nombre del enlace').fill('Portafolio')
  await field('Dirección').fill('ejemplo.com/julia')
  await next()
  await field('Tu perfil').fill('Me gusta que las cosas queden documentadas.')
  await next()
  await expect(heading).toContainText('foto')
  await next()
  await expect(heading).toContainText('apartados')
  await next()
  await entry([
    ['Organización', 'Redes Ficticias'],
    ['Cargo', 'Becaria'],
    ['Qué hiciste 1', 'Cableé armarios'],
  ])
  await entry([['Grupo', 'Programación']])
  await entry([
    ['Titulación', 'Grado en Telecomunicación'],
    ['Centro', 'Universidad Inventada'],
  ])
  await entry([['Nombre del proyecto', 'Filtro FIR']])
  await entry([['Certificación', 'Curso de redes']])
  await entry([
    ['Idioma', 'Inglés'],
    ['Nivel', 'B2'],
  ])

  await expect(heading).toHaveText('Descarga tu CV')
  await check(page, 'descarga')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button('Descargar PDF').click(),
  ])
  expect(download.suggestedFilename()).toBe('CV - Júlia Soler (editable).pdf')
  const text = (await pdfText(new Uint8Array(readFileSync(await download.path())))).join('')
  const order = [
    'Júlia Soler',
    'documentadas',
    'Redes Ficticias',
    'Programación',
    'Universidad Inventada',
    'Filtro FIR',
    'Curso de redes',
    'Inglés',
  ]
  const found = order.map((value) => text.indexOf(value))
  expect(found).not.toContain(-1)
  expect(found).toEqual([...found].sort((a, b) => a - b))
  expect(foreign).toEqual([])
  expect(errors).toEqual([])
})
