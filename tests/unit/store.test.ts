import { createProject } from '../../src/model/create'
import { push, redo, startHistory, undo, type History } from '../../src/store/history'
import { loadProject, type ProjectStorage } from '../../src/store/persistence'

const typed = (...steps: [number, string | null, number][]) =>
  steps.reduce<History<number>>((h, [v, key, at]) => push(h, v, key, at), startHistory(0))

it('deshace y rehace', () => {
  const h = typed([1, null, 0], [2, null, 0])
  expect(undo(h).present).toBe(1)
  expect(redo(undo(h)).present).toBe(2)
  expect(undo(startHistory(0)).present).toBe(0)
  expect(redo(h)).toBe(h)
})

it('un cambio nuevo olvida lo que se podía rehacer', () => {
  expect(push(undo(typed([1, null, 0])), 5, null, 0).future).toEqual([])
})

it('teclear seguido en el mismo sitio cuenta como un paso', () => {
  expect(typed([1, 'name', 0], [2, 'name', 500], [3, 'name', 1400]).past).toEqual([0])
  expect(typed([1, 'name', 0], [2, 'name', 1500]).past).toEqual([0, 1])
  expect(typed([1, 'name', 0], [2, 'city', 10]).past).toEqual([0, 1])
})

it('tras deshacer, teclear en el mismo sitio es un paso nuevo', () => {
  const h = undo(typed([1, 'name', 0]))
  expect(push(h, 7, 'name', 10).past).toEqual([0])
})

it('no añade paso si nada cambia y recuerda como mucho 100', () => {
  const h = startHistory(0)
  expect(push(h, 0, null, 0)).toBe(h)
  let long = h
  for (let i = 1; i <= 150; i += 1) long = push(long, i, null, i)
  expect(long.past).toHaveLength(100)
  expect(long.past[0]).toBe(50)
})

const memory = (value: unknown, fail: Partial<Record<'read' | 'backup', boolean>> = {}) => {
  const backups: unknown[] = []
  const writes: unknown[] = []
  const storage: ProjectStorage = {
    read: async () => {
      if (fail.read) throw new Error('bloqueado')
      return value
    },
    write: async (p) => void writes.push(p),
    backup: async (raw) => {
      if (fail.backup) throw new Error('lleno')
      backups.push(raw)
    },
  }
  return { storage, backups, writes }
}

it('sin nada guardado empieza un CV nuevo en el idioma pedido', async () => {
  const result = await loadProject(memory(undefined).storage, 'ca')
  expect(result).toMatchObject({ status: 'new', canSave: true })
  expect(result.project.cvLanguage).toBe('ca')
})

it('recupera lo guardado', async () => {
  const project = createProject('es')
  const result = await loadProject(memory(project).storage, 'en')
  expect(result).toEqual({ status: 'loaded', canSave: true, project })
})

it('guarda copia de lo que no puede leer antes de empezar de nuevo', async () => {
  const { storage, backups, writes } = memory('basura')
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'recovered', canSave: true })
  expect(backups).toEqual(['basura'])
  expect(writes).toEqual([])
})

it('si no puede hacer la copia, no permite guardar encima', async () => {
  const { storage } = memory('basura', { backup: true })
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'recovered', canSave: false })
})

it('no toca un CV de una versión más nueva', async () => {
  const { storage, backups, writes } = memory({ schemaVersion: 99 })
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'newer', canSave: false })
  expect([backups, writes]).toEqual([[], []])
})

it('con el almacenamiento bloqueado la web sigue funcionando', async () => {
  const { storage } = memory(undefined, { read: true })
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'unavailable', canSave: false })
})
