const LIMIT = 100
const MERGE_MS = 1000

export type History<T> = {
  past: T[]
  present: T
  future: T[]
  lastKey: string | null
  lastAt: number
}

export const startHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  lastKey: null,
  lastAt: 0,
})

export function push<T>(h: History<T>, next: T, key: string | null, now: number): History<T> {
  if (next === h.present) return h
  const merge = key !== null && key === h.lastKey && now - h.lastAt < MERGE_MS
  const past = merge ? h.past : [...h.past, h.present].slice(-LIMIT)
  return { past, present: next, future: [], lastKey: key, lastAt: now }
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
  }
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h
  const [present, ...future] = h.future as [T, ...T[]]
  return { past: [...h.past, h.present], present, future, lastKey: null, lastAt: 0 }
}
