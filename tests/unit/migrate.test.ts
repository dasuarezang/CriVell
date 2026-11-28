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
    return { ...rest, header: { ...(rest.header as object), name: nom }, schemaVersion: 1 }
  },
}

it('aplica las migraciones en orden', () => {
  // la versión 1 es la actual del esquema, así que el ejemplo empieza en -1
  const raw = { ...old(), schemaVersion: -1 }
  const result = parseProject(raw, { [-1]: steps[0]!, 0: steps[1]! }, 1)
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
