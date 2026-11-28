// @vitest-environment node
import {
  addPage,
  addPiece,
  duplicatePiece,
  newImage,
  newSticker,
  newStroke,
  newText,
  removePage,
  removePiece,
  setArtStyle,
  setBackground,
  updatePiece,
} from '../../src/model/decor'
import { createProject } from '../../src/model/create'
import { parseProject } from '../../src/model/migrate'
import { projectSchema } from '../../src/model/schema'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const at = { page: 0, x: 50, y: 60 }
const asset = { mime: 'image/jpeg', data: JPEG_30x40 }

it('un CV guardado antes de las pegatinas se abre igual, con la hoja sin decorar', () => {
  const now = sampleProject()
  const { decor, background, extraPages, artStyle, ...layout } = now.layout
  const old = { ...now, schemaVersion: 1, layout }
  expect([decor, background, extraPages, artStyle]).toEqual([
    [],
    { kind: 'template', assetId: null },
    0,
    'notebook',
  ])
  expect(parseProject(old)).toEqual({ ok: true, project: now })
})

it('añadir, cambiar, duplicar y quitar piezas deja un CV válido', () => {
  let p = createProject('es')
  p = addPiece(p, newSticker('star', at))
  p = addPiece(p, newText('Hola', at))
  p = addPiece(p, newStroke('pen', '#2b4c9b', 0.6, [10, 10, 30, 20], 0))
  p = addPiece(p, newImage(at), asset)
  expect(p.layout.decor.map((d) => d.kind)).toEqual(['sticker', 'text', 'stroke', 'image'])
  expect(projectSchema.safeParse(p).success).toBe(true)
  const [sticker, , stroke] = p.layout.decor
  expect(stroke).toMatchObject({ x: 20, y: 15, points: [-10, -5, 10, 5] })

  p = updatePiece(p, sticker!.id, { rotation: 30 })
  expect(updatePiece(p, sticker!.id, { rotation: 30 })).toBe(p)
  p = duplicatePiece(p, sticker!.id)
  expect(p.layout.decor).toHaveLength(5)
  expect(p.layout.decor.at(-1)).toMatchObject({ kind: 'sticker', rotation: 30, x: 54, y: 64 })
  expect(new Set(p.layout.decor.map((d) => d.id)).size).toBe(5)
  expect(projectSchema.safeParse(p).success).toBe(true)
})

it('una imagen se guarda mientras alguien la use', () => {
  let p = addPiece(createProject('es'), newImage(at), asset)
  const first = p.layout.decor[0]!
  p = duplicatePiece(p, first.id)
  p = removePiece(p, first.id)
  expect(Object.keys(p.assets)).toHaveLength(1)
  p = removePiece(p, p.layout.decor[0]!.id)
  expect(p.assets).toEqual({})
})

it('el fondo con imagen la guarda y la suelta al cambiarlo', () => {
  let p = setBackground(createProject('es'), 'image', asset)
  expect(p.layout.background.kind).toBe('image')
  expect(Object.keys(p.assets)).toHaveLength(1)
  expect(projectSchema.safeParse(p).success).toBe(true)
  p = setBackground(p, 'kraft')
  expect(p.layout.background).toEqual({ kind: 'kraft', assetId: null })
  expect(p.assets).toEqual({})
  expect(setBackground(p, 'kraft')).toBe(p)
})

it('hojas de más y estilo de la hoja libre', () => {
  let p = addPage(createProject('es'))
  expect(p.layout.extraPages).toBe(1)
  p = addPiece(p, newSticker('star', { page: 1, x: 40, y: 40 }))
  // al quitar la hoja, lo que tenía pasa a la anterior: no se pierde
  p = removePage(p, 1)
  expect(p.layout.extraPages).toBe(0)
  expect(p.layout.decor[0]!.page).toBe(0)
  expect(removePage(p, 1)).toBe(p)
  expect(setArtStyle(p, 'typewriter').layout.artStyle).toBe('typewriter')
})

it('una pieza sin su imagen no es un CV válido', () => {
  const p = addPiece(createProject('es'), newImage(at), asset)
  expect(projectSchema.safeParse({ ...p, assets: {} }).success).toBe(false)
})
