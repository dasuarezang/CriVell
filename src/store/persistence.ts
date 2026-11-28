import { createStore, get, set, update } from 'idb-keyval'
import { createProject } from '../model/create'
import { parseProject } from '../model/migrate'
import { CURRENT_VERSION, type Project } from '../model/schema'

export type WriteResult =
  { kind: 'saved'; revision: number } | { kind: 'conflict' } | { kind: 'newer' }

export type ProjectStorage = {
  read(): Promise<{ value: unknown; revision: number }>
  /** Solo escribe si lo guardado sigue en la revisión `expected` y no es de una versión más nueva. */
  write(project: Project, expected: number): Promise<WriteResult>
  backup(raw: unknown): Promise<void>
}

const KEY = 'crivell.project'
const READ_TIMEOUT_MS = 5000

export function open(record: unknown): { value: unknown; revision: number } {
  if (typeof record === 'object' && record !== null && 'revision' in record && 'project' in record)
    if (typeof record.revision === 'number')
      return { value: record.project, revision: record.revision }
  return { value: record, revision: 0 }
}

const isNewer = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  'schemaVersion' in value &&
  typeof value.schemaVersion === 'number' &&
  value.schemaVersion > CURRENT_VERSION

export function compareAndSet(
  record: unknown,
  project: Project,
  expected: number,
): { record: unknown; result: WriteResult } {
  const { value, revision } = open(record)
  if (isNewer(value)) return { record, result: { kind: 'newer' } }
  if (revision !== expected) return { record, result: { kind: 'conflict' } }
  const next = expected + 1
  return { record: { revision: next, project }, result: { kind: 'saved', revision: next } }
}

// IndexedDB y no localStorage: las fotos no caben en 5 MB
export function indexedDbStorage(): ProjectStorage {
  const db = createStore('crivell', 'project')
  return {
    read: async () => open(await get(KEY, db)),
    write: async (project, expected) => {
      let result: WriteResult = { kind: 'conflict' }
      // `update` lee y escribe en la misma transacción: nadie se cuela en medio
      await update(
        KEY,
        (record: unknown) => {
          const outcome = compareAndSet(record, project, expected)
          result = outcome.result
          return outcome.record
        },
        db,
      )
      return result
    },
    backup: async (raw) => set(`crivell.backup.${new Date().toISOString()}`, raw, db),
  }
}

export type Loaded = {
  status: 'new' | 'loaded' | 'recovered' | 'newer' | 'unavailable'
  project: Project
  canSave: boolean
  revision: number
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('sin respuesta')), READ_TIMEOUT_MS)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export async function loadProject(
  storage: ProjectStorage,
  language: Project['cvLanguage'],
): Promise<Loaded> {
  const fresh = (status: Loaded['status'], canSave: boolean, revision = 0): Loaded => ({
    status,
    canSave,
    revision,
    project: createProject(language),
  })

  let stored: Awaited<ReturnType<ProjectStorage['read']>>
  try {
    stored = await withTimeout(storage.read())
  } catch {
    return fresh('unavailable', false)
  }
  const { value, revision } = stored
  if (value === undefined) return fresh('new', true, revision)

  const parsed = parseProject(value)
  if (parsed.ok) return { status: 'loaded', canSave: true, revision, project: parsed.project }
  if (parsed.reason === 'newer') return fresh('newer', false, revision)

  try {
    await storage.backup(value)
  } catch {
    return fresh('recovered', false, revision)
  }
  return fresh('recovered', true, revision)
}
