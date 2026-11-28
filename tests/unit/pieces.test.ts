// @vitest-environment node
import { setBlockStyle } from '../../src/editor/blocks'
import { anchorAt } from '../../src/editor/pieces'
import { buildPdf } from '../../src/export/pdf'
import { onlyVisible } from '../../src/export/visible'
import { createProject } from '../../src/model/create'
import {
  addPage,
  addPiece,
  newImage,
  newSticker,
  newStroke,
  newText,
  setBackground,
} from '../../src/model/decor'
import { setSectionVisible } from '../../src/model/operations'
import { BACKGROUNDS, type Project } from '../../src/model/schema'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { STICKERS, STICKER_NAMES } from '../../src/render/stickers'
import { usedFonts } from '../../src/render/used'
import { fontFiles } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { pdfText } from './pdfText'
import { sampleProject } from './sample'

const asset = { mime: 'image/jpeg', data: JPEG_30x40 }
const layout = (p: Project) => layoutSheet(p, measure)
const block = (p: Project, id: string) =>
  layout(p)
    .pages.flat()
    .find((b) => b.id === id)!

it.each(STICKER_NAMES)('la pegatina %s se dibuja dentro de su caja', (name) => {
  const p = addPiece(
    createProject('es'),
    newSticker(name, { page: 0, x: 100, y: 100 }, '#c0392b', 'Hola'),
  )
  const [piece] = layout(p).pieces
  expect(piece!.items.length).toBeGreaterThan(0)
  expect(piece!.w).toBeCloseTo(30, 5)
  expect(piece!.h).toBeCloseTo((30 * STICKERS[name]!.h) / STICKERS[name]!.w, 5)
})

it('una pegatina soltada sobre un apartado se mueve con él', () => {
  let p = sampleProject()
  const before = block(p, 'skills')
  const at = { page: before.page, x: before.x + 10, y: before.y + 4 }
  const sticker = { ...newSticker('star', at), anchor: anchorAt(p, at) }
  expect(sticker.anchor).toEqual({ block: 'skills', dx: 10, dy: 4 })
  p = addPiece(p, sticker)
  // al ocultar lo de arriba, habilidades sube y la estrella con él
  p = setSectionVisible(p, 'experience', false)
  const after = block(p, 'skills')
  expect(after.y).toBeLessThan(before.y)
  expect(layout(p).pieces[0]).toMatchObject({ cx: after.x + 10, cy: after.y + 4 })
  // y se oculta con él, también en lo que viaja a una empresa
  const hidden = setSectionVisible(p, 'skills', false)
  expect(layout(hidden).pieces).toEqual([])
  expect(onlyVisible(hidden).layout.decor).toEqual([])
})

it('fuera de todo apartado no se pega a nada', () => {
  expect(anchorAt(sampleProject(), { page: 0, x: 100, y: 290 })).toBeNull()
})

it('las hojas añadidas y las que piden las piezas existen', () => {
  expect(layout(addPage(createProject('es'))).pages).toHaveLength(2)
  const p = addPiece(createProject('es'), newSticker('star', { page: 2, x: 50, y: 50 }))
  expect(layout(p).pages).toHaveLength(3)
  expect(layout(p).backgrounds).toHaveLength(3)
})

it.each(BACKGROUNDS.filter((b) => b !== 'image'))(
  'el fondo %s se pinta y el PDF sale',
  async (kind) => {
    const p = setBackground(sampleProject(), kind)
    const { bytes } = await buildPdf(p, fontFiles())
    expect(bytes.length).toBeGreaterThan(1000)
  },
)

it('el texto de pegatinas y textos sueltos es texto de verdad en el PDF, aunque vaya girado', async () => {
  let p = sampleProject()
  p = addPiece(p, { ...newText('Disponible en junio', { page: 0, x: 100, y: 260 }), rotation: 25 })
  p = addPiece(p, newSticker('stamp', { page: 0, x: 160, y: 250 }, '#c0392b', 'LISTO'))
  p = addPiece(p, newStroke('marker', '#ffe45c', 4, [20, 280, 90, 281], 0))
  p = addPiece(p, newImage({ page: 0, x: 40, y: 250 }), asset)
  p = setBackground(p, 'image', asset)
  expect(usedFonts(layout(p).pages, layout(p).pieces)).toContain('hand')
  const { bytes, pages } = await buildPdf(p, fontFiles())
  expect(pages).toBe(1)
  const text = (await pdfText(bytes)).join('\n')
  expect(text).toContain('Disponible en junio')
  expect(text).toContain('LISTO')
  // los apartados se leen antes que la decoración
  expect(text.indexOf('Júlia Soler')).toBeLessThan(text.indexOf('LISTO'))
})

it('avisa de decoración sobre texto y de texto que se leerá mal, sin impedirlo', () => {
  const p = sampleProject()
  const name = block(p, 'header')
  const over = addPiece(p, newSticker('postit', { page: 0, x: name.x + 15, y: name.y + 6 }))
  expect(layout(over).warnings).toContain('decor-covers-text')
  // un subrayado fluorescente no tapa: se lee a través
  const marked = addPiece(p, newStroke('marker', '#ffe45c', 5, [15, name.y + 5, 60, name.y + 5], 0))
  expect(layout(marked).warnings).toEqual([])
  expect(layout(p).warnings).toEqual([])
  const accented = setBlockStyle(p, measure, 'summary', { accent: '#2b4c9b' })
  expect(layout(setBackground(accented, 'kraft')).warnings).toContain('low-contrast')
  expect(layout(setBackground(p, 'image', asset)).warnings).toContain('low-contrast')
  expect(layout(setBackground(p, 'grid')).warnings).toEqual([])
})
