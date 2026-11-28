const LIMIT = 100
const MERGE_MS = 1000
const GROUP_MS = 5000

export type History<T> = {
  past: T[]
  present: T
  future: T[]
  lastKey: string | null
  lastAt: number
  /** Cuándo empezó el paso que se está agrupando. */
  since: number
}

export const startHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  lastKey: null,
  lastAt: 0,
  since: 0,
})

export function push<T>(h: History<T>, next: T, key: string | null, now: number): History<T> {
  if (next === h.present) return h
  const merge =
    key !== null && key === h.lastKey && now - h.lastAt < MERGE_MS && now - h.since < GROUP_MS
  const past = merge ? h.past : [...h.past, h.present].slice(-LIMIT)
  const since = merge ? h.since : now
  return { past, present: next, future: [], lastKey: key, lastAt: now, since }
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h
  const present = h.past[h.past.length - 1] as T
  return {
    past: h.past.slice(0, -1),
    present,
    future: [h.present, ...h.future],
    lastKey: null,
    lastAt: 0,
    since: 0,
  }
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h
  const [present, ...future] = h.future as [T, ...T[]]
  const past = [...h.past, h.present]
  return { past, present, future, lastKey: null, lastAt: 0, since: 0 }
}
