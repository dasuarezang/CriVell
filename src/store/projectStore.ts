import { createStore } from 'zustand/vanilla'
import { createProject } from '../model/create'
import type { Project } from '../model/schema'
import { push, redo, startHistory, undo, type History } from './history'
import { loadProject, type Loaded, type ProjectStorage } from './persistence'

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
}

export function createProjectStore(storage: ProjectStorage, channel?: Channel) {
  let history: History<Project> = startHistory(createProject())
  let canSave = false
  let dirty = false
  let writing: Promise<void> | null = null

  const store = createStore<State>()((set, get) => {
    const view = () => ({
      project: history.present,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    })

    // se escribe al momento: una escritura aplazada se pierde si se recarga la página
    const flush = (): Promise<void> => {
      if (writing) return writing
      if (!canSave || !dirty) return Promise.resolve()
      dirty = false
      writing = storage.write(history.present).then(
        () => {
          writing = null
          set({ saveFailed: false })
          channel?.postMessage('saved')
          return flush()
        },
        () => {
          writing = null
          dirty = true
          set({ saveFailed: true })
        },
      )
      return writing
    }

    const apply = (next: History<Project>) => {
      if (next === history) return
      history = next
      dirty = true
      set(view())
      void flush()
    }

    const adopt = (loaded: Loaded) => {
      history = startHistory(loaded.project)
      canSave = loaded.canSave
      set({ ...view(), ready: true, status: loaded.status, canSave })
    }

    if (channel)
      channel.onmessage = () => {
        const { ready, project } = get()
        // con cambios sin guardar mandan los de esta pestaña
        if (!ready || dirty || writing) return
        void loadProject(storage, project.cvLanguage).then((loaded) => {
          if (!dirty && !writing && (loaded.status === 'loaded' || loaded.status === 'newer'))
            adopt(loaded)
        })
      }

    return {
      ...view(),
      ready: false,
      status: 'new',
      saveFailed: false,
      canSave: false,
      load: async (language) => adopt(await loadProject(storage, language)),
      update: (recipe, key) => {
        if (!get().ready) return
        const next = recipe(history.present)
        apply(push(history, next, key ?? null, Date.now()))
      },
      undo: () => apply(undo(history)),
      redo: () => apply(redo(history)),
      flush,
    }
  })

  return store
}

export type ProjectStore = ReturnType<typeof createProjectStore>
