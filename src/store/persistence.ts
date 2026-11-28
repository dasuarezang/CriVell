import { get, set } from 'idb-keyval'
import { createProject } from '../model/create'
import { parseProject } from '../model/migrate'
import type { Project } from '../model/schema'

export type ProjectStorage = {
  read(): Promise<unknown>
  write(project: Project): Promise<void>
  backup(raw: unknown): Promise<void>
}

const KEY = 'crivell.project'

// IndexedDB y no localStorage: las fotos no caben en 5 MB
export const indexedDbStorage = (): ProjectStorage => ({
  read: async () => get(KEY),
  write: async (project) => set(KEY, project),
  backup: async (raw) => set(`crivell.backup.${new Date().toISOString()}`, raw),
})

export type Loaded = {
  status: 'new' | 'loaded' | 'recovered' | 'newer' | 'unavailable'
  project: Project
  canSave: boolean
}

export async function loadProject(
  storage: ProjectStorage,
  language: Project['cvLanguage'],
): Promise<Loaded> {
  const fresh = (status: Loaded['status'], canSave: boolean): Loaded => ({
    status,
    canSave,
    project: createProject(language),
  })

  let raw: unknown
  try {
    raw = await storage.read()
  } catch {
    return fresh('unavailable', false)
  }
  if (raw === undefined) return fresh('new', true)

  const parsed = parseProject(raw)
  if (parsed.ok) return { status: 'loaded', canSave: true, project: parsed.project }
  if (parsed.reason === 'newer') return fresh('newer', false)

  try {
    await storage.backup(raw)
  } catch {
    return fresh('recovered', false)
  }
  return fresh('recovered', true)
}
