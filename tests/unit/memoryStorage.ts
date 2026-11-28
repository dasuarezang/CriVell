import { compareAndSet, open, type ProjectStorage } from '../../src/store/persistence'

// mismo criterio de escritura que IndexedDB, en memoria
export function memoryStorage(initial?: unknown) {
  const state = {
    record: initial === undefined ? undefined : (structuredClone(initial) as unknown),
    writes: 0,
    failing: false,
    backups: [] as unknown[],
  }
  const storage: ProjectStorage = {
    read: async () => open(structuredClone(state.record)),
    write: async (project, expected) => {
      if (state.failing) throw new Error('lleno')
      const outcome = compareAndSet(state.record, structuredClone(project), expected)
      if (outcome.result.kind === 'saved') {
        state.record = outcome.record
        state.writes += 1
      }
      return outcome.result
    },
    backup: async (raw) => void state.backups.push(raw),
  }
  const name = () =>
    (open(state.record).value as { header: { name: string } } | undefined)?.header.name
  return { state, storage, name }
}
