import { createProject } from '../../src/model/create'
import { newId } from '../../src/model/ids'
import {
  addCustomSection,
  addEntry,
  moveEntry,
  removeEntry,
  setCvLanguage,
  setCvType,
  setHeader,
  setLinks,
  setSectionTitle,
  setSectionVisible,
  setSummary,
  updateEntry,
} from '../../src/model/operations'
import { projectSchema, type Project, type SectionKind } from '../../src/model/schema'
import { sampleProject } from './sample'

const valid = (p: Project) => projectSchema.safeParse(p).success
const section = (p: Project, id: string) => p.sections.find((s) => s.id === id)!
const entries = (p: Project, id: string) => {
  const s = section(p, id)
  return s.kind === 'summary' ? [] : (s.entries as { id: string }[])
}
const shown = (p: Project) => p.sections.filter((s) => s.visible).map((s) => s.id)

it.each<SectionKind>([
  'experience',
  'education',
  'projects',
  'skills',
  'languages',
  'certifications',
  'publications',
  'volunteering',
  'awards',
])('añade una entrada vacía y válida a %s', (kind) => {
  const { project, entryId } = addEntry(createProject(), kind)
  expect(entries(project, kind).map((e) => e.id)).toEqual([entryId])
  expect(valid(project)).toBe(true)
})

it('una experiencia nueva trae ya un cargo que rellenar', () => {
  const { project } = addEntry(createProject(), 'experience')
  const s = section(project, 'experience')
  expect(s.kind === 'experience' && s.entries[0]!.roles).toHaveLength(1)
})

it('cambia y ordena entradas sin tocar el original', () => {
  const first = addEntry(createProject(), 'languages')
  const second = addEntry(first.project, 'languages')
  const p = second.project
  const named = updateEntry(p, 'languages', first.entryId, { name: 'Inglés' })
  expect(entries(named, 'languages')[0]).toMatchObject({ name: 'Inglés' })
  expect(entries(p, 'languages')[0]).toMatchObject({ name: '' })
  expect(entries(moveEntry(named, 'languages', 0, 1), 'languages').map((e) => e.id)).toEqual([
    second.entryId,
    first.entryId,
  ])
})

it('si nada cambia devuelve el mismo CV, para no ensuciar el deshacer', () => {
  const p = sampleProject()
  expect(setHeader(p, { name: p.header.name })).toBe(p)
  expect(setLinks(p, structuredClone(p.header.links))).toBe(p)
  expect(setSummary(p, 'Busco prácticas de redes')).toBe(p)
  expect(setSectionVisible(p, 'skills', true)).toBe(p)
  expect(setSectionTitle(p, 'skills', '')).toBe(p)
  expect(updateEntry(p, 'skills', 's1', { name: 'Programación' })).toBe(p)
  expect(updateEntry(p, 'skills', 'no', { name: 'x' })).toBe(p)
  expect(moveEntry(p, 'skills', 0, 0)).toBe(p)
  expect(removeEntry(p, 'skills', 'no')).toBe(p)
  expect(setCvType(p, 'general')).toBe(p)
  expect(setCvLanguage(p, 'es')).toBe(p)
})

it('añade un apartado propio', () => {
  const { project, sectionId } = addCustomSection(createProject())
  expect(section(project, sectionId)).toMatchObject({ kind: 'custom', visible: true, title: '' })
  expect(valid(project)).toBe(true)
})

it.each([
  ['general', ['summary', 'experience', 'education', 'projects', 'skills', 'languages']],
  [
    'student',
    ['summary', 'education', 'projects', 'experience', 'skills', 'languages', 'volunteering'],
  ],
  [
    'phd',
    [
      'summary',
      'education',
      'publications',
      'projects',
      'experience',
      'skills',
      'languages',
      'awards',
    ],
  ],
  [
    'industry',
    ['summary', 'experience', 'skills', 'education', 'projects', 'certifications', 'languages'],
  ],
  [
    'faculty',
    ['summary', 'experience', 'publications', 'education', 'projects', 'awards', 'languages'],
  ],
] as const)('el perfil %s decide qué apartados salen y en qué orden', (type, expected) => {
  const from = type === 'general' ? setCvType(createProject(), 'phd') : createProject()
  const p = setCvType(from, type)
  expect(p.cvType).toBe(type)
  expect(shown(p)).toEqual(expected)
  expect(valid(p)).toBe(true)
})

it('cambiar de perfil nunca oculta un apartado con contenido', () => {
  const p = setCvType(sampleProject(), 'general')
  const next = setCvType(p, 'industry')
  expect(shown(next)).toEqual(expect.arrayContaining(['publications', 'awards', 'volunteering']))
  expect(next.sections).toHaveLength(p.sections.length)
})

it('rechaza entradas o bloques repetidos y bloques que no apuntan a nada', () => {
  const block = {
    id: 'b',
    sectionId: 'skills',
    entryId: 's1',
    page: 0,
    col: 0,
    span: 12,
    y: 20,
    style: { frame: false, titleAlign: 'left' as const, accent: null },
  }
  const with_ = (blocks: (typeof block)[]) => {
    const p = sampleProject()
    p.layout.blocks = blocks as Project['layout']['blocks']
    return valid(p)
  }
  expect(with_([block])).toBe(true)
  expect(with_([{ ...block, sectionId: 'header', entryId: null as unknown as string }])).toBe(true)
  expect(with_([block, block])).toBe(false)
  expect(with_([{ ...block, sectionId: 'nada' }])).toBe(false)
  expect(with_([{ ...block, entryId: 'nada' }])).toBe(false)

  const repeated = sampleProject()
  const skills = section(repeated, 'skills')
  if (skills.kind === 'skills') skills.entries.push({ ...skills.entries[0]! })
  expect(valid(repeated)).toBe(false)
})

it('un nombre interno de JavaScript no cuenta como imagen guardada', () => {
  const p = sampleProject()
  const education = section(p, 'education')
  if (education.kind === 'education') education.entries[0]!.logo = 'toString'
  expect(valid(p)).toBe(false)
})

it('genera ids sin necesidad de https', () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  const ids = new Set(Array.from({ length: 50 }, newId))
  expect(ids.size).toBe(50)
  expect(createProject().id).toBeTruthy()
  vi.unstubAllGlobals()
})
