import { createProject } from '../../src/model/create'
import { setHeader, setSectionVisible } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import type { ProjectStorage } from '../../src/store/persistence'
import { createProjectStore, type Channel, type ProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const name = (value: string) => (p: Project) => setHeader(p, { name: value })
const hideProjects = (p: Project) => setSectionVisible(p, 'projects', false)
const projectsShown = (p: Project) => p.sections.find((s) => s.id === 'projects')?.visible
const settle = () => vi.advanceTimersByTimeAsync(0)
const stored = (state: { record: unknown }) => (state.record as { project: Project }).project
const type = (store: ProjectStore, value: string) => store.getState().update(name(value), 'name')

async function loaded(storage: ProjectStorage, channel?: Channel) {
  const store = createProjectStore(storage, channel)
  await store.getState().load('es')
  return store
}

function wired() {
  const a: Channel = { onmessage: null, postMessage: () => b.onmessage?.(new MessageEvent('m')) }
  const b: Channel = { onmessage: null, postMessage: () => a.onmessage?.(new MessageEvent('m')) }
  return [a, b] as const
}

it('antes de cargar no acepta cambios ni escribe', async () => {
  const project = setHeader(createProject('es'), { name: 'Guardado' })
  const disk = memoryStorage({ revision: 1, project })
  const store = createProjectStore(disk.storage)
  type(store, 'Pisado')
  await store.getState().load('es')
  expect(store.getState().project.header.name).toBe('Guardado')
  expect(disk.state.writes).toBe(0)
})

it('empieza a guardar en cuanto cambia y agrupa lo que llega mientras tanto', async () => {
  const disk = memoryStorage()
  const store = await loaded(disk.storage)
  for (const v of ['J', 'Jú', 'Júl', 'Júli']) type(store, v)
  expect(disk.name()).toBe('J')
  await store.getState().flush()
  expect(disk.state.writes).toBe(2)
  expect(disk.name()).toBe('Júli')
})

it('deshacer y rehacer también se guardan', async () => {
  const disk = memoryStorage()
  const store = await loaded(disk.storage)
  type(store, 'Júlia')
  store.getState().undo()
  await settle()
  expect(disk.name()).toBe('')
  store.getState().redo()
  await settle()
  expect(disk.name()).toBe('Júlia')
})

it('si falla al escribir avisa y lo reintenta solo', async () => {
  const disk = memoryStorage()
  const store = await loaded(disk.storage)
  disk.state.failing = true
  type(store, 'a')
  await settle()
  expect(store.getState().saveFailed).toBe(true)
  expect(store.getState().unsaved()).toBe(true)

  disk.state.failing = false
  await vi.advanceTimersByTimeAsync(2000)
  expect(disk.name()).toBe('a')
  expect(store.getState().saveFailed).toBe(false)
  expect(store.getState().unsaved()).toBe(false)
})

it('sin poder guardar, lo escrito cuenta como pendiente', async () => {
  const disk = memoryStorage()
  disk.storage.read = async () => {
    throw new Error('bloqueado')
  }
  const store = await loaded(disk.storage)
  expect(store.getState().unsaved()).toBe(false)
  type(store, 'a')
  expect(store.getState().unsaved()).toBe(true)
})

it('no acepta un cambio que dejaría el CV ilegible', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const disk = memoryStorage()
  const store = await loaded(disk.storage)
  store.getState().update((p) => ({ ...p, cvType: 'otro' }) as unknown as Project)
  await settle()
  expect(store.getState().project.cvType).toBe('general')
  expect(disk.state.writes).toBe(0)
  expect(error).toHaveBeenCalled()
  error.mockRestore()
})

it.each([
  ['con el formato actual', { revision: 7, project: { schemaVersion: 99 } }],
  ['con un formato desconocido', { schemaVersion: 99 }],
])('una pestaña antigua no pisa un CV más nuevo %s', async (_name, newer) => {
  const disk = memoryStorage()
  const store = await loaded(disk.storage)
  type(store, 'a')
  await settle()
  disk.state.record = structuredClone(newer)
  type(store, 'ab')
  await settle()
  await store.getState().flush()
  expect(disk.state.record).toEqual(newer)
  expect(store.getState().status).toBe('newer')
  expect(store.getState().unsaved()).toBe(true)
})

it('lo guardado en una pestaña aparece en la otra, que no lo pisa', async () => {
  const disk = memoryStorage()
  const [a, b] = wired()
  const first = await loaded(disk.storage, a)
  const second = await loaded(disk.storage, b)
  type(first, 'Júlia')
  await settle()
  expect(second.getState().project.header.name).toBe('Júlia')
  expect(second.getState().canUndo).toBe(false)
  await second.getState().flush()
  expect(disk.state.writes).toBe(1)
})

it.each([
  ['con avisos entre pestañas', true],
  ['sin avisos', false],
])('dos pestañas editando a la vez no pierden ningún cambio, %s', async (_name, notify) => {
  const disk = memoryStorage()
  const [a, b] = wired()
  const first = await loaded(disk.storage, notify ? a : undefined)
  const second = await loaded(disk.storage, notify ? b : undefined)
  type(first, 'Anna')
  second.getState().update(hideProjects)
  await settle()
  expect(stored(disk.state).header.name).toBe('Anna')
  expect(projectsShown(stored(disk.state))).toBe(false)
  expect(second.getState().project.header.name).toBe('Anna')
  if (notify) expect(projectsShown(first.getState().project)).toBe(false)
})

it('lo guardado por otra pestaña mientras esta cargaba no se pierde de vista', async () => {
  const disk = memoryStorage()
  const [a, b] = wired()
  const first = await loaded(disk.storage, a)
  const second = createProjectStore(disk.storage, b)
  const loading = second.getState().load('es')
  type(first, 'Júlia')
  await loading
  await settle()
  expect(second.getState().project.header.name).toBe('Júlia')
})
