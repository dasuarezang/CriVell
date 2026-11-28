import { createStore } from 'zustand/vanilla'
import { createProject } from '../model/create'
import { projectSchema, type Project } from '../model/schema'
import { push, redo, startHistory, undo, type History } from './history'
import { repair } from '../model/repair'
import { merge, same } from './merge'
import { loadProject, type Loaded, type ProjectStorage, type WriteResult } from './persistence'

const FIRST_RETRY_MS = 2000
const LAST_RETRY_MS = 30000

export type Channel = {
  postMessage(message: unknown): void
  onmessage: ((event: MessageEvent) => void) | null
}

type State = {
  ready: boolean
  project: Project
  status: Loaded['status']
  saveFailed: boolean
  canSave: boolean
  canUndo: boolean
  canRedo: boolean
  load(language: Project['cvLanguage']): Promise<void>
  update(recipe: (project: Project) => Project, key?: string): void
  undo(): void
  redo(): void
  flush(): Promise<void>
  /** Hay cambios que se perderían al cerrar ahora. */
  unsaved(): boolean
}

export function createProjectStore(storage: ProjectStorage, channel?: Channel) {
  let history: History<Project> = startHistory(createProject())
  // lo último que se sabe que hay guardado, y su número de revisión
  let base = history.present
  let revision = 0
  let canSave = false
  let dirty = false
  let writing = false
  let stale = false // otra pestaña ha guardado
  let failed = false
  let retryDelay = FIRST_RETRY_MS
  let retry: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | null = null

  const store = createStore<State>()((set, get) => {
    const view = () => ({
      project: history.present,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    })

    const lock = (status: Loaded['status']) => {
      canSave = false
      set({ status, canSave })
    }

    const fail = () => {
      dirty = true
      failed = true
      set({ saveFailed: true })
      clearTimeout(retry)
      retry = setTimeout(() => void flush(), retryDelay)
      retryDelay = Math.min(retryDelay * 2, LAST_RETRY_MS)
      return false
    }

    // junta lo que haya guardado otra pestaña con lo de esta
    const pull = async () => {
      const loaded = await loadProject(storage, history.present.cvLanguage)
      if (loaded.status === 'unavailable') return false
      if (loaded.status === 'loaded' && loaded.revision === revision) return true
      revision = loaded.revision
      if (loaded.status === 'newer') lock('newer')
      else if (!loaded.canSave) lock(loaded.status)
      else if (loaded.status === 'loaded') {
        const merged = repair(merge(base, history.present, loaded.project))
        const next = projectSchema.safeParse(merged).success ? merged : history.present
        base = loaded.project
        dirty = !same(next, base)
        canSave = true
        if (!same(next, history.present)) history = startHistory(next)
        set({ ...view(), status: 'loaded', canSave })
      }
      return true
    }

    const save = async () => {
      const snapshot = history.present
      dirty = false
      writing = true
      let result: WriteResult
      try {
        result = await storage.write(snapshot, revision)
      } catch {
        return fail()
      } finally {
        writing = false
      }
      if (result.kind === 'saved') {
        revision = result.revision
        base = snapshot
        retryDelay = FIRST_RETRY_MS
        clearTimeout(retry)
        set({ saveFailed: false })
        channel?.postMessage('saved')
        return true
      }
      dirty = true
      if (result.kind === 'newer') lock('newer')
      else stale = true
      return true
    }

    const pending = () => get().ready && (stale || (canSave && dirty))

    const work = async () => {
      while (pending()) {
        if (stale) {
          stale = false
          if (!(await pull())) {
            if (dirty) fail()
            return
          }
        } else if (!(await save())) return
      }
    }

    // se escribe al momento: una escritura aplazada se pierde si se recarga la página
    const flush = (): Promise<void> => {
      if (running) return running
      if (!pending()) return Promise.resolve()
      failed = false
      running = work().then(() => {
        running = null
        return failed ? undefined : flush()
      })
      return running
    }

    const apply = (next: History<Project>) => {
      if (next === history) return
      history = next
      dirty = true
      set(view())
      void flush()
    }

    if (channel)
      channel.onmessage = () => {
        stale = true
        void flush()
      }

    return {
      ...view(),
      ready: false,
      status: 'new',
      saveFailed: false,
      canSave: false,
      load: async (language) => {
        const loaded = await loadProject(storage, language)
        history = startHistory(loaded.project)
        base = loaded.project
        revision = loaded.revision
        canSave = loaded.canSave
        set({ ...view(), ready: true, status: loaded.status, canSave })
        await flush()
      },
      update: (recipe, key) => {
        if (!get().ready) return
        const next = recipe(history.present)
        if (next === history.present) return
        // un CV que no valide no se podría volver a abrir
        const check = projectSchema.safeParse(next)
        if (!check.success) {
          console.error('Cambio descartado', check.error)
          return
        }
        apply(push(history, next, key ?? null, Date.now()))
      },
      undo: () => apply(undo(history)),
      redo: () => apply(redo(history)),
      flush,
      unsaved: () => dirty || writing,
    }
  })

  return store
}

export type ProjectStore = ReturnType<typeof createProjectStore>
