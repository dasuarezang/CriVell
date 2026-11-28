import { createProject } from '../../src/model/create'
import { setHeaderName } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import type { ProjectStorage } from '../../src/store/persistence'
import { createProjectStore, type Channel } from '../../src/store/projectStore'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const disk = (initial?: unknown) => {
  const state = { value: initial, writes: 0, failing: false }
  const storage: ProjectStorage = {
    read: async () => structuredClone(state.value),
    write: async (p) => {
      if (state.failing) throw new Error('lleno')
      state.writes += 1
      state.value = structuredClone(p)
    },
    backup: async () => {},
  }
  return { state, storage }
}

const name = (value: string) => (p: Project) => setHeaderName(p, value)
const saved = (value: unknown) => (value as Project | undefined)?.header.name
const settle = () => vi.advanceTimersByTimeAsync(300)

async function loadedStore(storage: ProjectStorage, channel?: Channel) {
  const store = createProjectStore(storage, channel)
  await store.getState().load('es')
  return store
}

it('antes de cargar no acepta cambios ni escribe', async () => {
  const { state, storage } = disk(setHeaderName(createProject('es'), 'Guardado'))
  const store = createProjectStore(storage)
  store.getState().update(name('Pisado'))
  await settle()
  await store.getState().load('es')
  expect(store.getState().project.header.name).toBe('Guardado')
  expect(state.writes).toBe(0)
})

it('empieza a guardar en cuanto cambia y agrupa lo que llega mientras tanto', async () => {
  const { state, storage } = disk()
  const store = await loadedStore(storage)
  for (const v of ['J', 'Jú', 'Júl', 'Júli']) store.getState().update(name(v), 'name')
  expect(saved(state.value)).toBe('J')
  await store.getState().flush()
  expect(state.writes).toBe(2)
  expect(saved(state.value)).toBe('Júli')
})

it('deshacer y rehacer también se guardan', async () => {
  const { state, storage } = disk()
  const store = await loadedStore(storage)
  store.getState().update(name('Júlia'))
  expect(store.getState().canUndo).toBe(true)
  store.getState().undo()
  await settle()
  expect(saved(state.value)).toBe('')
  expect(store.getState().canRedo).toBe(true)
  store.getState().redo()
  await settle()
  expect(saved(state.value)).toBe('Júlia')
})

it('flush guarda sin esperar', async () => {
  const { state, storage } = disk()
  const store = await loadedStore(storage)
  store.getState().update(name('Júlia'))
  await store.getState().flush()
  expect(saved(state.value)).toBe('Júlia')
})

it('avisa si no puede escribir y se recupera después', async () => {
  const { state, storage } = disk()
  const store = await loadedStore(storage)
  state.failing = true
  store.getState().update(name('a'))
  await settle()
  expect(store.getState().saveFailed).toBe(true)
  state.failing = false
  store.getState().update(name('ab'))
  await settle()
  expect(store.getState().saveFailed).toBe(false)
  expect(saved(state.value)).toBe('ab')
})

it('no escribe nunca encima de un CV de una versión más nueva', async () => {
  const { state, storage } = disk({ schemaVersion: 99 })
  const store = await loadedStore(storage)
  store.getState().update(name('Júlia'))
  await settle()
  await store.getState().flush()
  expect(state.writes).toBe(0)
  expect(store.getState().status).toBe('newer')
})

it('lo guardado en una pestaña aparece en la otra, que no lo pisa', async () => {
  const { state, storage } = disk()
  const a: Channel = { onmessage: null, postMessage: () => b.onmessage?.(new MessageEvent('m')) }
  const b: Channel = { onmessage: null, postMessage: () => a.onmessage?.(new MessageEvent('m')) }
  const first = await loadedStore(storage, a)
  const second = await loadedStore(storage, b)

  first.getState().update(name('Júlia'))
  await settle()
  expect(second.getState().project.header.name).toBe('Júlia')
  expect(second.getState().canUndo).toBe(false)
  await second.getState().flush()
  expect(saved(state.value)).toBe('Júlia')
  expect(state.writes).toBe(1)
})
