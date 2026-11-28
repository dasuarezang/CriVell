import { createProject } from '../../src/model/create'
import {
  moveSection,
  removeEntry,
  setHeaderName,
  setSectionVisible,
} from '../../src/model/operations'
import { projectSchema, type Project, type SectionKind } from '../../src/model/schema'

const valid = (p: unknown) => projectSchema.safeParse(p).success

const section = <K extends SectionKind>(p: Project, kind: K) => {
  const found = p.sections.find((s) => s.kind === kind)
  if (!found) throw new Error(kind)
  return found as Extract<Project['sections'][number], { kind: K }>
}

const block = {
  id: 'b1',
  sectionId: 'header',
  entryId: null,
  page: 0,
  col: 0,
  span: 12,
  y: 0,
  style: { frame: false, titleAlign: 'left', accent: null },
} as const

const withProject = () => {
  const p = createProject('es')
  section(p, 'projects').entries.push({
    id: 'e1',
    title: 'Filtro FIR',
    period: { start: '2025-02', end: 'present', text: '' },
    tags: ['MATLAB'],
    bullets: ['Implementé un filtro FIR.'],
    link: '',
  })
  p.layout.blocks.push({ ...block, sectionId: section(p, 'projects').id, entryId: 'e1' })
  return p
}

it('el proyecto nuevo es válido y trae un apartado de cada tipo', () => {
  const p = createProject('ca')
  expect(valid(p)).toBe(true)
  expect(p.cvLanguage).toBe('ca')
  expect(p.sections.map((s) => s.kind).sort()).toEqual([
    'awards',
    'certifications',
    'education',
    'experience',
    'languages',
    'projects',
    'publications',
    'skills',
    'summary',
    'volunteering',
  ])
  expect(p.sections.filter((s) => s.visible).map((s) => s.kind)).toEqual([
    'summary',
    'experience',
    'education',
    'projects',
    'skills',
    'languages',
  ])
  expect(p.layout.photo.visible).toBe(false)
  expect(p.layout.photo.position).toBeNull()
  expect(p.layout.blocks).toEqual([])
})

it('acepta un proyecto con entradas y bloques', () => {
  expect(valid(withProject())).toBe(true)
})

it.each([
  ['se sale de las 12 columnas', { col: 1, span: 12 }],
  ['es demasiado estrecho', { span: 2 }],
  ['está por encima de la hoja', { y: -1 }],
])('rechaza un bloque que %s', (_name, change) => {
  const p = createProject('es')
  p.layout.blocks.push({ ...block, ...change })
  expect(valid(p)).toBe(false)
})

it('rechaza fechas imposibles', () => {
  const p = withProject()
  section(p, 'projects').entries[0]!.period.start = '2026-13'
  expect(valid(p)).toBe(false)
})

it('rechaza ids de apartado repetidos', () => {
  const p = createProject('es')
  p.sections[1]!.id = p.sections[0]!.id
  expect(valid(p)).toBe(false)
})

it('rechaza un logo o una foto que no estén guardados', () => {
  const a = createProject('es')
  section(a, 'education').entries.push({
    id: 'e2',
    degree: 'Grado',
    school: 'Universidad',
    logo: 'falta',
    period: { start: '', end: '', text: '' },
    details: '',
    highlights: [],
  })
  expect(valid(a)).toBe(false)

  const b = createProject('es')
  b.layout.photo.assetId = 'falta'
  expect(valid(b)).toBe(false)
  b.assets['falta'] = { mime: 'image/png', data: 'data:image/png;base64,AA==' }
  expect(valid(b)).toBe(true)
})

it('las operaciones no tocan el original', () => {
  const p = withProject()
  const copy = structuredClone(p)
  expect(setHeaderName(p, 'Júlia').header.name).toBe('Júlia')
  const id = section(p, 'projects').id
  expect(section(setSectionVisible(p, id, false), 'projects').visible).toBe(false)
  expect(moveSection(p, 0, 2).sections[2]!.id).toBe(p.sections[0]!.id)
  removeEntry(p, id, 'e1')
  expect(p).toEqual(copy)
})

it('quitar una entrada quita también su bloque suelto', () => {
  const p = withProject()
  const next = removeEntry(p, section(p, 'projects').id, 'e1')
  expect(section(next, 'projects').entries).toEqual([])
  expect(next.layout.blocks).toEqual([])
})

it.each([
  [-1, 0],
  [0, 99],
  [3, 3],
])('mover de %i a %i no cambia nada', (from, to) => {
  const p = createProject('es')
  expect(moveSection(p, from, to)).toBe(p)
})

it('rechaza datos que no conoce en cualquier nivel', () => {
  const p = createProject('es')
  expect(projectSchema.safeParse({ ...p, extra: 1 }).success).toBe(false)
  expect(projectSchema.safeParse({ ...p, header: { ...p.header, github: 'x' } }).success).toBe(
    false,
  )
})
