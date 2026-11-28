// @vitest-environment node
import { moveBlock, resetLayout, setBlockStyle } from '../../src/editor/blocks'
import { projectSchema, type Project } from '../../src/model/schema'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { sampleProject } from './sample'

const placed = (p: Project, id: string) =>
  layoutSheet(p, measure)
    .pages.flat()
    .find((b) => b.id === id)!
const framed = () => setBlockStyle(sampleProject(), measure, 'experience', { frame: true })

it('un recuadro o un color no fijan la posición: al cambiar de hoja se recoloca', () => {
  const project: Project = { ...framed(), template: 'modern' }
  expect(projectSchema.safeParse(project).success).toBe(true)
  expect(placed(project, 'experience')).toMatchObject({ col: 5, span: 7 })
  expect(placed(project, 'skills')).toMatchObject({ col: 0, span: 4 })
  // y el recuadro sigue ahí
  expect(
    placed(project, 'experience').items.filter((i) => i.kind === 'line').length,
  ).toBeGreaterThan(3)
})

it('quitar el retoque deja la hoja como estaba', () => {
  const project = setBlockStyle(framed(), measure, 'experience', { frame: false })
  expect(project.layout.blocks).toEqual([])
})

it('al mover un bloque sí se fijan todos, con su estilo', () => {
  const moved = moveBlock(framed(), measure, 'summary', { page: 0, col: 0, y: 200, span: 6 })
  expect(moved.layout.blocks.every((b) => !b.auto)).toBe(true)
  expect(moved.layout.blocks.find((b) => b.id === 'experience')!.style.frame).toBe(true)
  expect(placed(moved, 'summary')).toMatchObject({ col: 0, span: 6 })
  expect(placed({ ...moved, template: 'modern' }, 'summary')).toMatchObject({ col: 0, span: 6 })
})

it('Volver a la hoja original también quita los retoques', () => {
  expect(resetLayout(framed()).layout.blocks).toEqual([])
})
