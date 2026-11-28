import { createProject } from '../../src/model/create'
import { push, redo, startHistory, undo, type History } from '../../src/store/history'
import { loadProject } from '../../src/store/persistence'
import { memoryStorage } from './memoryStorage'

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

it('teclear mucho rato seguido se parte en varios pasos', () => {
  let h = startHistory(0)
  for (let i = 1; i <= 20; i += 1) h = push(h, i, 'name', i * 500)
  expect(h.past.length).toBeGreaterThan(1)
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

const blocked = (what: 'read' | 'backup', initial?: unknown) => {
  const disk = memoryStorage(initial)
  disk.storage[what] = async () => {
    throw new Error(what)
  }
  return disk.storage
}

it('sin nada guardado empieza un CV nuevo en el idioma pedido', async () => {
  const result = await loadProject(memoryStorage().storage, 'ca')
  expect(result).toMatchObject({ status: 'new', canSave: true, revision: 0 })
  expect(result.project.cvLanguage).toBe('ca')
})

it('recupera lo guardado', async () => {
  const project = createProject('es')
  const result = await loadProject(memoryStorage({ revision: 3, project }).storage, 'en')
  expect(result).toEqual({ status: 'loaded', canSave: true, revision: 3, project })
})

it('guarda copia de lo que no puede leer antes de empezar de nuevo', async () => {
  const { storage, state } = memoryStorage('basura')
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'recovered', canSave: true })
  expect(state.backups).toEqual(['basura'])
  expect(state.writes).toBe(0)
})

it('un dato que no se conoce no se tira en silencio: copia y aviso', async () => {
  const project = { ...createProject('es'), extra: 'importante' }
  const { storage, state } = memoryStorage({ revision: 1, project })
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'recovered' })
  expect(state.backups).toEqual([project])
})

it('si no puede hacer la copia, no permite guardar encima', async () => {
  const result = await loadProject(blocked('backup', 'basura'), 'es')
  expect(result).toMatchObject({ status: 'recovered', canSave: false })
})

it('no toca un CV de una versión más nueva', async () => {
  const { storage, state } = memoryStorage({ schemaVersion: 99 })
  expect(await loadProject(storage, 'es')).toMatchObject({ status: 'newer', canSave: false })
  expect([state.backups, state.writes]).toEqual([[], 0])
})

it('con el almacenamiento bloqueado la web sigue funcionando', async () => {
  const result = await loadProject(blocked('read'), 'es')
  expect(result).toMatchObject({ status: 'unavailable', canSave: false })
})

it('si leer no responde nunca, no se queda esperando', async () => {
  vi.useFakeTimers()
  const { storage } = memoryStorage()
  storage.read = () => new Promise(() => {})
  const result = loadProject(storage, 'es')
  await vi.advanceTimersByTimeAsync(5000)
  expect(await result).toMatchObject({ status: 'unavailable', canSave: false })
  vi.useRealTimers()
})
