import { createProject } from '../../src/model/create'
import { parseProject, type Migration } from '../../src/model/migrate'

const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown

it('un proyecto actual sale idéntico, también tras pasar por texto', () => {
  const project = createProject('es')
  expect(parseProject(project)).toEqual({ ok: true, project })
  expect(parseProject(roundTrip(project))).toStrictEqual({ ok: true, project })
})

it.each([
  ['nada', null],
  ['un texto', 'x'],
  ['una lista', []],
  ['un objeto vacío', {}],
  ['un proyecto sin cabecera', { ...createProject('es'), header: undefined }],
])('%s no es válido', (_name, raw) => {
  expect(parseProject(raw)).toEqual({ ok: false, reason: 'invalid' })
})

it('reconoce un CV de una versión más nueva', () => {
  expect(parseProject({ schemaVersion: 99 })).toEqual({ ok: false, reason: 'newer' })
})

// versión 0 inventada: sin `assets` y con el nombre fuera de la cabecera
const old = () => {
  const draft: Record<string, unknown> = { ...createProject('es'), schemaVersion: 0, nom: 'Júlia' }
  delete draft.assets
  return draft
}
const steps: Record<number, Migration> = {
  0: (d) => ({ ...d, assets: {} }),
  1: (d) => {
    const { nom, ...rest } = d
    return { ...rest, header: { ...(rest.header as object), name: nom } }
  },
}

it('aplica las migraciones en orden', () => {
  // la versión 2 es la actual del esquema
  const result = parseProject(old(), steps, 2)
  expect(result.ok && result.project.header.name).toBe('Júlia')
})

it('falta un paso: no es válido', () => {
  expect(parseProject(old(), {}, 1)).toEqual({ ok: false, reason: 'invalid' })
})

it('una migración que falla no rompe la carga', () => {
  const broken = {
    0: () => {
      throw new Error('roto')
    },
  }
  expect(parseProject(old(), broken, 1)).toEqual({ ok: false, reason: 'invalid' })
})
