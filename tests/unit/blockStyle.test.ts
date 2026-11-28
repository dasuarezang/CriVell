// @vitest-environment node
import { moveBlock, setBlockStyle } from '../../src/editor/blocks'
import { inParallel } from '../../src/editor/parallel'
import { PAGE } from '../../src/render/grid'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import type { Item } from '../../src/render/types'
import { sampleProject } from './sample'

const block = (p = sampleProject(), id = 'skills') =>
  layoutSheet(p, measure)
    .pages.flat()
    .find((b) => b.id === id)!

const texts = (items: Item[]) => items.filter((i) => i.kind === 'text')
const lines = (items: Item[]) => items.filter((i) => i.kind === 'line')

it('el color de acento pinta el título y su raya, no el texto', () => {
  const p = setBlockStyle(sampleProject(), measure, 'skills', { accent: '#2b4c9b' })
  const items = block(p).items
  expect(texts(items)[0]).toMatchObject({ text: 'Habilidades', color: '#2b4c9b' })
  expect(lines(items)[0]).toMatchObject({ color: '#2b4c9b' })
  expect(texts(items).at(-1)!.color).not.toBe('#2b4c9b')
})

it('el título centrado queda en medio del bloque', () => {
  const p = setBlockStyle(sampleProject(), measure, 'skills', { titleAlign: 'center' })
  const shown = block(p)
  const title = texts(shown.items)[0]!
  const middle = title.x + measure(title.text, title.font, title.size) / 2
  expect(middle).toBeCloseTo(shown.x + shown.w / 2)
})

it('el recuadro rodea el bloque y deja aire por dentro', () => {
  const plain = block()
  const framed = block(setBlockStyle(sampleProject(), measure, 'skills', { frame: true }))
  expect(framed.h).toBeCloseTo(plain.h + 4)
  expect(lines(framed.items)).toHaveLength(lines(plain.items).length + 4)
  for (const item of texts(framed.items)) {
    expect(item.x).toBeGreaterThanOrEqual(framed.x + 2)
    expect(item.x + measure(item.text, item.font, item.size)).toBeLessThanOrEqual(
      framed.x + framed.w - 2 + 0.01,
    )
  }
})

it('avisa solo cuando hay bloques uno al lado de otro', () => {
  const p = sampleProject()
  const parallel = (project = p) => inParallel(layoutSheet(project, measure).pages)
  expect(parallel()).toBe(false)
  const narrow = moveBlock(p, measure, 'skills', { page: 0, col: 0, y: PAGE.margin, span: 6 })
  const beside = moveBlock(narrow, measure, 'languages', {
    page: 0,
    col: 6,
    y: PAGE.margin,
    span: 6,
  })
  expect(parallel(beside)).toBe(true)
})
