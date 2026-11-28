// @vitest-environment node
import { PDFDocument } from 'pdf-lib'
import { moveBlock, setBlockStyle } from '../../src/editor/blocks'
import { buildPdf } from '../../src/export/pdf'
import { contrastRatio as contrast } from '../../src/design/contrast'
import { setPhoto } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import { columnX, MIN_MARGIN, PAGE, spanWidth } from '../../src/render/grid'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { missingChars } from '../../src/render/missing'
import { themeOf, type Template } from '../../src/render/themes'
import type { Item } from '../../src/render/types'
import { fontFiles } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { pdfText } from './pdfText'
import { sampleProject } from './sample'

const TEMPLATES: Template[] = ['ats', 'word', 'modern', 'art']
const on = (template: Template, project = sampleProject()): Project => ({ ...project, template })
const photo = (p: Project) => setPhoto(p, { mime: 'image/jpeg', data: JPEG_30x40 })

function endless(): Project {
  const p = sampleProject()
  const long = 'x'.repeat(300)
  p.header.name = long
  p.header.email = `${long}@ejemplo.com`
  p.header.links = [{ id: 'k', label: long, url: long }]
  for (const s of p.sections) {
    if (s.kind === 'skills') s.entries = [{ id: 's', name: long, items: [long, 'C'] }]
    if (s.kind === 'languages') s.entries = [{ id: 'l', name: long, level: long }]
    if (s.kind === 'projects') s.entries[0]!.tags = [long, 'MATLAB']
  }
  return p
}

const right = (item: Item) => {
  if (item.kind === 'text') return item.x + measure(item.text, item.font, item.size)
  if (item.kind === 'line') return Math.max(item.x1, item.x2)
  if (item.kind === 'circle') return item.x + item.r
  return 'w' in item ? item.x + item.w : item.x
}

it.each(TEMPLATES)('%s: nada se sale de su bloque, ni con textos enormes', (template) => {
  for (const project of [on(template), on(template, photo(endless()))]) {
    const { pages } = layoutSheet(project, measure)
    for (const block of pages.flat()) {
      expect(block.x).toBeCloseTo(columnX(block.col), 3)
      for (const item of block.items) {
        expect(right(item), JSON.stringify(item).slice(0, 80)).toBeLessThanOrEqual(
          block.x + spanWidth(block.span) + 0.01,
        )
        if (item.kind === 'text') {
          expect(item.size).toBeGreaterThanOrEqual(8)
          expect(item.x).toBeGreaterThanOrEqual(MIN_MARGIN)
          expect(item.y).toBeLessThanOrEqual(PAGE.height)
        }
      }
    }
  }
})

it.each(TEMPLATES)('%s: el PDF lleva el texto del CV en orden de lectura', async (template) => {
  const project = on(template, photo(sampleProject()))
  const { bytes } = await buildPdf(project, fontFiles())
  const text = (await pdfText(bytes)).join('').replace(/\s+/g, '')
  for (const value of [
    'JúliaSoler',
    'RedesFicticias',
    'MATLAB',
    'Python',
    'Inglés',
    'Primerpremio',
  ])
    expect(text).toContain(value)
  expect(text.indexOf('RedesFicticias')).toBeLessThan(text.indexOf('Primerpremio'))
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(
    layoutSheet(project, measure).pages.length,
  )
})

it('moderna empieza en dos columnas, con el nombre en la barra lateral', () => {
  const blocks = layoutSheet(on('modern'), measure).pages.flat()
  const col = (id: string) => blocks.find((b) => b.id === id)!.col
  expect([col('header'), col('skills'), col('languages')]).toEqual([0, 0, 0])
  expect([col('summary'), col('experience'), col('education')]).toEqual([5, 5, 5])
  expect(blocks.find((b) => b.id === 'summary')!.y).toBe(PAGE.margin)
})

it('en moderna la foto va encima del nombre y no tapa nada', () => {
  const view = layoutSheet(on('modern', photo(sampleProject())), measure)
  const header = view.pages[0]!.find((b) => b.id === 'header')!
  const first = header.items.find((i) => i.kind === 'text')!
  expect(view.photo!.x + view.photo!.w).toBeLessThan(columnX(4))
  expect(first.kind === 'text' && first.y).toBeGreaterThan(view.photo!.y + view.photo!.h)
  expect(view.warnings).toEqual([])
})

it.each(TEMPLATES)('%s: con foto en su sitio no se tapa texto', (template) => {
  expect(layoutSheet(on(template, photo(sampleProject())), measure).warnings).toEqual([])
})

it('la franja de compacta sigue al nombre aunque se mueva', () => {
  const band = (p: Project) =>
    layoutSheet(p, measure)
      .backgrounds.flat()
      .find((i) => i.kind === 'rect')!
  expect(band(on('word'))).toMatchObject({ x: 0, y: 0, w: PAGE.width, color: '#1f2a44' })
  const moved = moveBlock(on('word'), measure, 'header', { page: 0, col: 2, y: 200, span: 8 })
  const header = layoutSheet(moved, measure)
    .pages.flat()
    .find((b) => b.id === 'header')!
  expect(band(moved)).toMatchObject({ x: header.x, y: header.y, w: header.w, h: header.h })
  const red = setBlockStyle(on('word'), measure, 'header', { accent: '#9a3324' })
  expect(band(red).color).toBe('#9a3324')
})

it('los colores de cada hoja se leen sobre su fondo', () => {
  const accents = ['#2b4c9b', '#1f6f4a', '#9a3324', '#0f6674']
  const compact = themeOf('word').header
  for (const band of [compact.band!, ...accents])
    for (const color of [compact.name, compact.headline, compact.contact])
      expect(contrast(color, band), `${color} sobre ${band}`).toBeGreaterThanOrEqual(4.5)
  for (const [template, paper] of [
    ['ats', '#ffffff'],
    ['modern', '#eef2f8'],
    ['art', '#fffdf7'],
    ['art', '#ffe45c'],
  ] as const) {
    const t = themeOf(template)
    for (const color of [t.ink, t.soft, t.accent, t.date])
      expect(contrast(color, paper), `${color} sobre ${paper}`).toBeGreaterThanOrEqual(4.5)
  }
})

it('moderna y cuaderno pintan su hoja; clásica y compacta no', () => {
  const kinds = (t: Template) =>
    new Set(layoutSheet(on(t), measure).backgrounds[0]!.map((i) => i.kind))
  expect(kinds('ats').size).toBe(0)
  expect(kinds('modern')).toEqual(new Set(['rect']))
  expect(kinds('art')).toEqual(new Set(['rect', 'line', 'circle']))
})

it('se avisa de los signos que no tiene la letra de esa hoja', () => {
  const p = sampleProject()
  p.header.name = 'Júlia Ω'
  // Latin Modern y Carlito tienen la omega; la letra manuscrita no
  expect(missingChars(on('word', p))).toEqual([])
  expect(missingChars(on('art', p))).toEqual(['Ω'])
})
