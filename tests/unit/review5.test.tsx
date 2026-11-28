/** Lo que encontró la revisión de la fase 5. */
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { resetLayout } from '../../src/editor/blocks'
import { pack } from '../../src/export/payload'
import { setLang } from '../../src/i18n'
import { readCv } from '../../src/import/read'
import { addPiece, newImage, newSticker, newStroke, newText } from '../../src/model/decor'
import { addPage, setBackground } from '../../src/model/decor'
import { DECOR_LIMITS, projectSchema, type Project } from '../../src/model/schema'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { createProjectStore } from '../../src/store/projectStore'
import { JPEG_30x40 } from './jpeg'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

const at = { page: 0, x: 100, y: 100 }
const image = { mime: 'image/jpeg', data: JPEG_30x40 }

const stroke = (n: number) =>
  newStroke(
    'pen',
    '#2b2b2b',
    1,
    Array.from({ length: n }, (_, i) => 20 + ((i * 7) % 1600) / 10),
    0,
  )

/** El CV más cargado que deja hacer el editor. */
function fullest(): Project {
  let p = sampleProject()
  const each = 4000
  for (let n = 0; n + each <= DECOR_LIMITS.points; n += each) p = addPiece(p, stroke(each))
  for (let n = 0; n + 2000 <= DECOR_LIMITS.text; n += 2000)
    p = addPiece(p, newText('ñ'.repeat(2000), at))
  while (p.layout.decor.length < 500) p = addPiece(p, newSticker('star', at))
  return p
}

it('el CV más cargado se guarda y se vuelve a abrir', async () => {
  const project = fullest()
  expect(projectSchema.safeParse(project).success).toBe(true)
  const backup = JSON.stringify({ app: 'crivell', project })
  expect((await readCv(new TextEncoder().encode(backup))).ok).toBe(true)
  expect((await pack(project)).length).toBeGreaterThan(0)
})

it('pasado el límite de trazos, textos o imágenes, el CV no vale', () => {
  const over = (p: Project) => projectSchema.safeParse(p).success
  let lines = sampleProject()
  for (let n = 0; n <= DECOR_LIMITS.points; n += 4000) lines = addPiece(lines, stroke(4000))
  expect(over(lines)).toBe(false)
  let words = sampleProject()
  for (let n = 0; n <= DECOR_LIMITS.text; n += 2000)
    words = addPiece(words, newText('a'.repeat(2000), at))
  expect(over(words)).toBe(false)
  let pictures = sampleProject()
  for (let n = 0; n <= DECOR_LIMITS.images; n += 1)
    pictures = addPiece(pictures, newImage(at), image)
  expect(over(pictures)).toBe(false)
})

it('volver a la hoja original quita también dibujos, fondo y hojas', () => {
  let p = addPiece(sampleProject(), newImage(at), image)
  p = addPage(setBackground(p, 'kraft'))
  const clean = resetLayout(p)
  expect(clean.layout).toMatchObject({
    decor: [],
    extraPages: 0,
    background: { kind: 'template', assetId: null },
  })
  expect(clean.assets).toEqual({})
  expect(resetLayout(clean)).toBe(clean)
})

it.each([
  ['ats', 'notebook'],
  ['art', 'typewriter'],
] as const)('un texto amarillo en %s (%s) avisa con el fondo de la hoja', (template, artStyle) => {
  const base = sampleProject()
  const project = { ...base, template, layout: { ...base.layout, artStyle } }
  const yellow = { ...newText('Hola', { page: 0, x: 150, y: 260 }), color: '#ffe45c' }
  expect(layoutSheet(addPiece(project, yellow), measure).warnings).toContain('low-contrast')
  expect(layoutSheet(addPiece(project, newText('Hola', at)), measure).warnings).not.toContain(
    'low-contrast',
  )
})

describe('en el editor', () => {
  beforeEach(async () => {
    window.history.replaceState(null, '', '/#name')
    await setLang('es')
  })

  async function renderSheet(project = sampleProject()) {
    const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
    await store.getState().load('es')
    render(<App store={store} />)
    return { layout: () => store.getState().project.layout }
  }
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
  const down = (x: number, y: number, pointerId = 1, pointerType = 'mouse') => ({
    clientX: x,
    clientY: y,
    button: 0,
    pointerId,
    pointerType,
  })

  it('con la hoja llena se dice, y la paleta sigue a mano', async () => {
    let p = sampleProject()
    for (let i = 0; i < 500; i += 1) p = addPiece(p, newSticker('star', at))
    const { layout } = await renderSheet(p)
    await click('Pegatinas')
    await click('Corazón')
    expect(layout().decor).toHaveLength(500)
    expect(screen.getByRole('alert')).toHaveTextContent('La hoja ya no admite más')
    expect(screen.getByRole('button', { name: 'Corazón' })).toBeInTheDocument()
  }, 60_000)

  it('lo nuevo cae en la hoja recién añadida, y se puede pasar de hoja', async () => {
    const { layout } = await renderSheet()
    await click('Añadir hoja')
    await click('Texto')
    await click('Añadir texto')
    expect(layout().decor[0]).toMatchObject({ page: 1 })
    await click('A la hoja anterior')
    expect(layout().decor[0]).toMatchObject({ page: 0 })
    await click('A la hoja siguiente')
    expect(layout().decor[0]).toMatchObject({ page: 1 })
  })

  it('el foco va a la pieza nueva y, al quitarla, vuelve a la paleta', async () => {
    await renderSheet()
    await click('Pegatinas')
    await click('Estrella')
    const piece = screen.getByRole('button', { name: 'Pieza Estrella' })
    expect(piece).toHaveFocus()
    fireEvent.keyDown(piece, { key: 'Delete' })
    expect(within(screen.getByRole('toolbar')).getAllByRole('button')[0]).toHaveFocus()
  })

  it('con el dedo, una pieza sin elegir no se arrastra', async () => {
    const { layout } = await renderSheet(addPiece(sampleProject(), newSticker('star', at)))
    const piece = screen.getByRole('button', { name: 'Pieza Estrella' })
    expect(piece).toHaveClass('touch-manipulation')
    fireEvent.pointerDown(piece, down(100, 100, 1, 'touch'))
    fireEvent.pointerMove(piece, down(160, 160, 1, 'touch'))
    fireEvent.pointerUp(piece, down(160, 160, 1, 'touch'))
    expect(layout().decor[0]).toMatchObject({ x: 100, y: 100 })
    fireEvent.click(piece)
    expect(piece).toHaveClass('touch-none')
  })

  it('un dibujo sin elegir solo se toca en su línea: lo de debajo sigue a mano', async () => {
    await renderSheet(
      addPiece(sampleProject(), newStroke('pen', '#2b2b2b', 1, [20, 20, 190, 280], 0)),
    )
    const piece = screen.getByRole('button', { name: 'Pieza Dibujo' })
    expect(piece).toHaveClass('pointer-events-none')
    expect(piece.querySelector('polyline')).toBeInTheDocument()
  })

  it('un segundo dedo no estropea el trazo', async () => {
    const { layout } = await renderSheet()
    await click('Dibujo')
    await click('Boli')
    const page = screen.getByTestId('surface-0')
    page.getBoundingClientRect = () => ({ left: 0, top: 0, width: 210, height: 297 }) as DOMRect
    fireEvent.pointerDown(page, down(20, 270, 1))
    fireEvent.pointerMove(page, down(60, 270, 1))
    fireEvent.pointerDown(page, down(180, 20, 2))
    fireEvent.pointerMove(page, down(190, 30, 2))
    fireEvent.pointerUp(page, down(190, 30, 2))
    fireEvent.pointerMove(page, down(100, 270, 1))
    fireEvent.pointerUp(page, down(100, 270, 1))
    expect(layout().decor).toHaveLength(1)
    expect(layout().decor[0]).toMatchObject({ x: 60, y: 270 })
  })
})
