import { createProject } from '../../src/model/create'
import type { Block, Project } from '../../src/model/schema'
import { blockLines } from '../../src/render/content'
import { columnX, MIN_MARGIN, PAGE, spanWidth } from '../../src/render/grid'
import { effectiveBlocks, layoutSheet, resolve } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import type { Item } from '../../src/render/types'
import { sampleProject } from './sample'

const box = (id: string, col: number, span: number, y: number, height: number) => ({
  id,
  page: 0,
  col,
  span,
  y,
  height,
})

const placed = (p: Project) => layoutSheet(p, measure).pages.flat()
const words = (items: Item[]) => items.flatMap((i) => (i.kind === 'text' ? [i.text] : []))
const block = (over: Partial<Block> & Pick<Block, 'id' | 'sectionId'>): Block => ({
  entryId: null,
  page: 0,
  col: 0,
  span: 12,
  y: 15,
  style: { frame: false, titleAlign: 'left', accent: null },
  ...over,
})

it('las doce columnas llenan el ancho entre márgenes', () => {
  expect(columnX(0)).toBe(15)
  expect(spanWidth(12)).toBeCloseTo(180)
  expect(columnX(6) + spanWidth(6)).toBeCloseTo(195)
})

it('si chocan baja el de abajo, y al encoger el de arriba vuelve a su sitio', () => {
  expect(resolve([box('a', 0, 12, 20, 30), box('b', 0, 12, 30, 10)])[1]).toMatchObject({ y: 50 })
  expect(resolve([box('a', 0, 12, 20, 5), box('b', 0, 12, 30, 10)])[1]).toMatchObject({ y: 30 })
})

it('en columnas distintas no se tocan', () => {
  expect(resolve([box('a', 0, 6, 20, 30), box('b', 6, 6, 20, 10)])[1]).toMatchObject({ y: 20 })
})

it('a igual altura manda el orden de la lista', () => {
  expect(resolve([box('b', 0, 12, 20, 10), box('a', 0, 12, 20, 10)]).map((r) => r.y)).toEqual([
    20, 30,
  ])
})

it('el orden del resultado es el de la entrada y repetirlo no cambia nada', () => {
  const boxes = [box('b', 0, 12, 100, 10), box('a', 0, 12, 20, 90)]
  const once = resolve(boxes)
  expect(once.map((r) => r.id)).toEqual(['b', 'a'])
  expect(resolve(boxes.map((b, i) => ({ ...b, y: once[i]!.y })))).toEqual(once)
})

it('lo que no cabe pasa entero a la página siguiente, delante de lo que hubiera', () => {
  const [moved, after] = resolve([
    box('a', 0, 12, 270, 40),
    { ...box('c', 0, 12, 15, 10), page: 1 },
  ])
  expect(moved).toMatchObject({ id: 'a', page: 1, y: 15 })
  expect(after).toMatchObject({ page: 1, y: 55 })
})

it('un CV vacío es una página en blanco', () => {
  expect(layoutSheet(createProject('es'), measure).pages).toEqual([[]])
})

it('de salida es una columna, con la cabecera primero y en el orden de los apartados', () => {
  const blocks = placed(sampleProject())
  expect(blocks.map((b) => b.id).slice(0, 3)).toEqual(['header', 'summary', 'experience'])
  expect(blocks.every((b) => b.x === 15 && Math.abs(b.w - 180) < 0.01)).toBe(true)
  const [header, summary] = blocks
  expect(summary!.y).toBeCloseTo(header!.y + header!.h + 4)
})

it('no salen los apartados ocultos ni los vacíos', () => {
  const p = sampleProject()
  p.sections.find((s) => s.id === 'skills')!.visible = false
  const awards = p.sections.find((s) => s.id === 'awards')!
  if (awards.kind === 'awards') awards.entries = []
  const ids = placed(p).map((b) => b.id)
  expect(ids).not.toContain('skills')
  expect(ids).not.toContain('awards')
  expect(ids).toContain('languages')
})

it('un apartado más alto que una página se reparte por líneas sin perder ninguna', () => {
  const p = sampleProject()
  const experience = p.sections.find((s) => s.id === 'experience')!
  if (experience.kind !== 'experience') throw new Error('experience')
  const [first] = experience.entries
  experience.entries = Array.from({ length: 40 }, (_, i) => ({ ...first!, id: `e${i}` }))

  const parts = placed(p).filter((b) => b.id === 'experience')
  expect(parts.length).toBeGreaterThan(2)
  const expected = words(
    blockLines(p, 'experience', null, spanWidth(12), measure).flatMap((l) => l.items),
  )
  expect(words(parts.flatMap((b) => b.items))).toEqual(expected)
  for (const part of parts) {
    expect(part.y).toBeGreaterThanOrEqual(MIN_MARGIN)
    expect(part.y + part.h).toBeLessThanOrEqual(PAGE.height - PAGE.margin + 0.01)
  }
})

it('respeta los bloques que la persona ha colocado y añade al final los que falten', () => {
  const p = sampleProject()
  p.layout.blocks = [
    block({ id: 'header', sectionId: 'header', y: 40 }),
    block({ id: 'skills', sectionId: 'skills', col: 6, span: 6, y: 120 }),
  ]
  const blocks = placed(p)
  expect(blocks.find((b) => b.id === 'header')!.y).toBe(40)
  expect(blocks.find((b) => b.id === 'skills')).toMatchObject({ y: 120, x: columnX(6) })
  const summary = blocks.find((b) => b.id === 'summary')!
  expect(summary.y + summary.h).toBeGreaterThan(120)
  expect(effectiveBlocks(p)).toHaveLength(p.sections.length + 1)
})

it('una entrada con bloque propio sale una sola vez', () => {
  const p = sampleProject()
  p.layout.blocks = [
    block({ id: 'experience:e1', sectionId: 'experience', entryId: 'e1', y: 200, span: 6 }),
  ]
  const text = words(placed(p).flatMap((b) => b.items))
  expect(text.filter((t) => t.includes('Redes Ficticias'))).toHaveLength(1)
})

it('nada empieza por encima del margen mínimo ni quedan páginas en blanco', () => {
  const p = sampleProject()
  p.layout.blocks = [
    block({ id: 'header', sectionId: 'header', y: 0 }),
    block({ id: 'skills', sectionId: 'skills', page: 5, y: 20 }),
  ]
  const { pages } = layoutSheet(p, measure)
  expect(pages.every((page) => page.length > 0)).toBe(true)
  expect(Math.min(...pages.flat().map((b) => b.y))).toBe(MIN_MARGIN)
})
