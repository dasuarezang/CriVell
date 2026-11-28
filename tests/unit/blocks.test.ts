// @vitest-environment node
import {
  attachEntry,
  detachEntry,
  moveBlock,
  resetLayout,
  resizeBlock,
  setBlockStyle,
} from '../../src/editor/blocks'
import { snap } from '../../src/editor/snap'
import { createProject } from '../../src/model/create'
import { setHeader } from '../../src/model/operations'
import { projectSchema, type Project } from '../../src/model/schema'
import { columnX, PAGE } from '../../src/render/grid'
import { layoutSheet, type Placed } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { sampleProject } from './sample'

const placed = (p: Project) => layoutSheet(p, measure).pages.flat()
const at = (p: Project, id: string) => placed(p).find((b) => b.id === id)!
const spot = ({ page, col, y }: Placed) => ({ page, col, y: Math.round(y * 100) / 100 })
/** Dónde está cada cosa, a la centésima de milímetro. */
const picture = (p: Project) =>
  placed(p).map((b) => ({ id: b.id, ...spot(b), span: b.span, h: b.h }))
const valid = (p: Project) => expect(projectSchema.safeParse(p).success).toBe(true)

it('tras el primer movimiento los demás se quedan donde estaban', () => {
  const before = sampleProject()
  const last = placed(before).at(-1)!
  const after = moveBlock(before, measure, last.id, { page: last.page, col: 0, y: 270 })
  valid(after)
  for (const block of placed(before))
    if (block.id !== last.id) expect(spot(at(after, block.id)), block.id).toEqual(spot(block))
})

it('mover al mismo sitio no cambia nada', () => {
  const p = moveBlock(sampleProject(), measure, 'skills', { page: 1, col: 0, y: 41 })
  const own = p.layout.blocks.find((b) => b.id === 'skills')!
  expect(moveBlock(p, measure, 'skills', own)).toBe(p)
  expect(moveBlock(p, measure, 'no-existe', own)).toBe(p)
})

it('el que se suelta gana el empate a la misma altura', () => {
  const p = sampleProject()
  const target = at(p, 'experience')
  const after = moveBlock(p, measure, 'languages', { page: target.page, col: 0, y: target.y })
  expect(at(after, 'languages').y).toBeCloseTo(target.y)
  expect(at(after, 'experience').y).toBeGreaterThan(at(after, 'languages').y)
})

it('nunca se sale de las doce columnas ni baja de tres', () => {
  let p = moveBlock(sampleProject(), measure, 'skills', { page: 9, col: 40, y: -50 })
  const block = () => p.layout.blocks.find((b) => b.id === 'skills')!
  expect(block()).toMatchObject({ col: 0, y: 10 })
  p = resizeBlock(p, measure, 'skills', 'left', 11)
  expect(block()).toMatchObject({ col: 9, span: 3 })
  p = resizeBlock(p, measure, 'skills', 'right', 0)
  expect(block()).toMatchObject({ col: 9, span: 3 })
  p = resizeBlock(p, measure, 'skills', 'left', -4)
  expect(block()).toMatchObject({ col: 0, span: 12 })
  p = resizeBlock(p, measure, 'skills', 'right', 5)
  expect(block()).toMatchObject({ col: 0, span: 6 })
  p = moveBlock(p, measure, 'skills', { page: 0, col: 11, y: 400 })
  expect(block()).toMatchObject({ col: 6, y: PAGE.height - 10 })
  valid(p)
})

it('con la hoja vacía de nombre, mover no desplaza a los demás', () => {
  const p = setHeader(sampleProject(), {
    name: '',
    headline: '',
    location: '',
    email: '',
    phone: '',
  })
  p.header.links = []
  const shown = { ...p, header: { ...p.header, name: 'Tu nombre' } }
  const after = moveBlock(p, measure, 'skills', { page: 0, col: 0, y: 260 })
  const stored = after.layout.blocks.find((b) => b.id === 'experience')!
  expect(stored.y).toBeCloseTo(at(shown, 'experience').y)
})

it('el aspecto del bloque se guarda', () => {
  const p = setBlockStyle(sampleProject(), measure, 'skills', { frame: true, accent: '#2b4c9b' })
  expect(p.layout.blocks.find((b) => b.id === 'skills')!.style).toEqual({
    frame: true,
    titleAlign: 'left',
    accent: '#2b4c9b',
  })
  expect(setBlockStyle(p, measure, 'skills', { frame: true })).toBe(p)
  valid(p)
})

const twoProjects = () => {
  const p = sampleProject()
  const s = p.sections.find((x) => x.id === 'projects')!
  if (s.kind === 'projects') s.entries.push({ ...s.entries[0]!, id: 'p2', title: 'Antena' })
  return p
}

it('sacar una entrada y devolverla deja la hoja como estaba', () => {
  const p = twoProjects()
  const out = detachEntry(p, measure, 'projects', 'p1')
  valid(out)
  expect(at(out, 'projects:p1')).toBeDefined()
  const next = placed(p)[placed(p).findIndex((b) => b.id === 'projects') + 1]!
  expect(at(out, next.id).y).toBeGreaterThan(at(out, 'projects:p1').y)
  expect(detachEntry(out, measure, 'projects', 'p1')).toBe(out)
  const back = attachEntry(out, 'projects', 'p1')
  valid(back)
  expect(picture(back)).toEqual(picture(p))
  expect(attachEntry(back, 'projects', 'p1')).toBe(back)
})

it('volver a la hoja original deja la de la plantilla', () => {
  const p = sampleProject()
  expect(resetLayout(p)).toBe(p)
  const moved = moveBlock(p, measure, 'skills', { page: 0, col: 3, y: 200 })
  expect(placed(resetLayout(moved))).toEqual(placed(p))
})

describe('guías', () => {
  const others = () => {
    const empty = setHeader(createProject('es'), { name: 'Pau' })
    return placed(empty)
  }

  it('sin nada cerca, va por columnas y pasos de 2 mm desde el margen', () => {
    const result = snap({ x: columnX(3) + 5, y: 101.3 }, 4, [])
    expect(result).toEqual({ col: 3, y: 101, guides: [] })
  })

  it('atrae a los márgenes y los señala', () => {
    const result = snap({ x: 17, y: PAGE.margin + 2.5 }, 4, [])
    expect(result.col).toBe(0)
    expect(result.y).toBe(PAGE.margin)
    expect(result.guides).toContainEqual({ axis: 'y', at: PAGE.margin })
    expect(result.guides).toContainEqual({ axis: 'x', at: PAGE.margin })
  })

  it('atrae al centro de la hoja', () => {
    const result = snap({ x: columnX(3), y: 147 }, 6, [])
    expect(result.y).toBe(PAGE.height / 2)
    expect(result.guides).toContainEqual({ axis: 'x', at: PAGE.width / 2 })
    expect(result.guides).toContainEqual({ axis: 'y', at: PAGE.height / 2 })
  })

  it('atrae al borde de arriba de otro bloque y a justo debajo', () => {
    const [header] = others()
    const other = { ...header!, y: 80, h: 11, col: 6, x: columnX(6) }
    expect(snap({ x: 15, y: 82 }, 6, [other]).y).toBe(80)
    const below = snap({ x: 15, y: 93 }, 6, [other])
    expect(below.y).toBe(95)
    expect(below.guides).toContainEqual({ axis: 'y', at: 95 })
    expect(snap({ x: columnX(6), y: 200 }, 6, [other]).guides).toContainEqual({
      axis: 'x',
      at: columnX(6),
    })
  })
})
