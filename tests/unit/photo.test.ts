// @vitest-environment node
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { moveBlock, movePhoto, resetLayout } from '../../src/editor/blocks'
import { buildPdf } from '../../src/export/pdf'
import { createProject } from '../../src/model/create'
import { setPhoto, setPhotoVisible } from '../../src/model/operations'
import { projectSchema, type Project } from '../../src/model/schema'
import { PAGE } from '../../src/render/grid'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { jpegSize } from '../../src/render/photo'
import { fontFiles } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const asset = { mime: 'image/jpeg', data: JPEG_30x40 }
const withPhoto = (p = sampleProject()) => setPhoto(p, asset)
const sheet = (p: Project) => layoutSheet(p, measure)
const valid = (p: Project) => expect(projectSchema.safeParse(p).success).toBe(true)

it('lee el tamaño del JPEG', () => {
  expect(jpegSize(JPEG_30x40)).toEqual({ width: 30, height: 40 })
  expect(jpegSize('bm8=')).toBeNull()
})

it('de salida no hay foto', () => {
  expect(sheet(createProject()).photo).toBeNull()
})

it('al ponerla se ve arriba a la derecha y la cabecera le deja sitio', () => {
  const p = withPhoto()
  valid(p)
  const { photo, pages, warnings } = sheet(p)
  expect(photo).toMatchObject({ page: 0, w: 30, h: 40, rotation: 0, y: PAGE.margin })
  expect(photo!.x + photo!.w).toBeCloseTo(PAGE.width - PAGE.margin)
  expect(warnings).toEqual([])
  const next = pages[0]![1]!
  expect(next.y).toBeGreaterThanOrEqual(photo!.y + photo!.h)
})

it('cambiarla o quitarla borra la anterior', () => {
  const first = withPhoto()
  const second = setPhoto(first, asset)
  expect(Object.keys(second.assets)).toEqual([second.layout.photo.assetId])
  expect(second.layout.photo.assetId).not.toBe(first.layout.photo.assetId)
  const none = setPhoto(second, null)
  expect(none.assets).toEqual({})
  expect(none.layout.photo).toEqual({ assetId: null, visible: false, position: null })
  expect(setPhoto(none, null)).toBe(none)
  valid(none)
})

it('se puede ocultar sin perderla', () => {
  const hidden = setPhotoVisible(withPhoto(), false)
  expect(sheet(hidden).photo).toBeNull()
  expect(Object.keys(hidden.assets)).toHaveLength(1)
  expect(setPhotoVisible(hidden, false)).toBe(hidden)
  expect(sheet(setPhotoVisible(hidden, true)).photo).not.toBeNull()
})

it('moverla no hace saltar los bloques y nunca sale de la hoja', () => {
  const p = withPhoto()
  const before = sheet(p).pages.flat()
  const moved = movePhoto(p, measure, { page: 0, x: 500, y: -40, width: 400, rotation: 405 })
  valid(moved)
  const { photo } = sheet(moved)
  expect(moved.layout.photo.position).toMatchObject({ width: 80, rotation: 45 })
  const radians = Math.PI / 4
  const half = (photo!.w * Math.cos(radians) + photo!.h * Math.sin(radians)) / 2
  expect(photo!.x + photo!.w / 2 + half).toBeLessThanOrEqual(PAGE.width + 0.01)
  expect(photo!.y + photo!.h / 2 - half).toBeGreaterThanOrEqual(-0.01)
  for (const block of sheet(moved).pages.flat().slice(1)) {
    const was = before.find((b) => b.id === block.id)!
    expect(block.y, block.id).toBeCloseTo(was.y, 1)
  }
  expect(sheet(resetLayout(moved)).photo).toEqual(sheet(p).photo)
  expect(movePhoto(createProject(), measure, moved.layout.photo.position!)).toEqual(
    expect.objectContaining({ assets: {} }),
  )
})

it('avisa si tapa texto, sin impedirlo', () => {
  const over = movePhoto(withPhoto(), measure, {
    page: 0,
    x: PAGE.margin,
    y: PAGE.margin,
    width: 30,
    rotation: 0,
  })
  expect(sheet(over).warnings).toEqual(['photo-covers-text'])
  const away = movePhoto(over, measure, { page: 0, x: 195, y: 250, width: 15, rotation: 0 })
  expect(sheet(away).warnings).toEqual([])
})

it('mover un bloque con foto puesta no desplaza a los demás', () => {
  const p = withPhoto()
  const before = sheet(p).pages.flat()
  const moved = moveBlock(p, measure, 'languages', { page: 1, col: 0, y: 260 })
  for (const block of sheet(moved).pages.flat()) {
    if (block.id === 'languages') continue
    expect(block.y, block.id).toBeCloseTo(before.find((b) => b.id === block.id)!.y, 1)
  }
})

type Matrix = [number, number, number, number, number, number]
const multiply = ([a, b, c, d, e, f]: Matrix, [A, B, C, D, E, F]: Matrix): Matrix => [
  a * A + c * B,
  b * A + d * B,
  a * C + c * D,
  b * C + d * D,
  a * E + c * F + e,
  b * E + d * F + f,
]

/** Las esquinas de la imagen en la página, en mm desde arriba a la izquierda. */
async function imageCorners(bytes: Uint8Array) {
  const task = getDocument({ data: bytes.slice() })
  const page = await (await task.promise).getPage(1)
  const { fnArray, argsArray } = await page.getOperatorList()
  const stack: Matrix[] = []
  let current: Matrix = [1, 0, 0, 1, 0, 0]
  let corners: number[][] = []
  fnArray.forEach((fn, i) => {
    if (fn === OPS.save) stack.push(current)
    if (fn === OPS.restore) current = stack.pop()!
    if (fn === OPS.transform) current = multiply(current, argsArray[i] as Matrix)
    if (fn === OPS.paintImageXObject)
      corners = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ].map(([u, v]) => {
        const [a, b, c, d, e, f] = current
        const mm = 25.4 / 72
        return [(a * u! + c * v! + e) * mm, PAGE.height - (b * u! + d * v! + f) * mm]
      })
  })
  await task.destroy()
  return corners
}

it('en el PDF queda en el mismo sitio y con el mismo giro', async () => {
  const p = movePhoto(withPhoto(), measure, { page: 0, x: 120, y: 200, width: 30, rotation: 30 })
  const { photo } = sheet(p)
  const { bytes } = await buildPdf(p, fontFiles())
  const corners = await imageCorners(bytes)
  const { x, y, w, h, rotation } = photo!
  const angle = (rotation * Math.PI) / 180
  // en pantalla se gira alrededor del centro, en el sentido del reloj
  const turn = (dx: number, dy: number) => [
    x + w / 2 + dx * Math.cos(angle) - dy * Math.sin(angle),
    y + h / 2 + dx * Math.sin(angle) + dy * Math.cos(angle),
  ]
  const expected = [
    turn(-w / 2, h / 2),
    turn(w / 2, h / 2),
    turn(w / 2, -h / 2),
    turn(-w / 2, -h / 2),
  ]
  expect(corners).toHaveLength(4)
  corners.forEach((corner, i) => {
    expect(corner[0]).toBeCloseTo(expected[i]![0]!, 1)
    expect(corner[1]).toBeCloseTo(expected[i]![1]!, 1)
  })
})
