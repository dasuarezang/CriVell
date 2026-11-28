type Item = { id: string }

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isList = (v: unknown): v is Item[] =>
  Array.isArray(v) && v.every((item) => isRecord(item) && typeof item.id === 'string')

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a))
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]))
  if (!isRecord(a) || !isRecord(b)) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => same(a[key], b[key]))
}

function mergeLists(base: Item[], ours: Item[], theirs: Item[]): Item[] {
  const byId = (list: Item[]) => new Map(list.map((item) => [item.id, item]))
  const [b, o, t] = [byId(base), byId(ours), byId(theirs)]
  const ids = (list: Item[], other: Map<string, Item>) =>
    list.map((item) => item.id).filter((id) => other.has(id))
  // manda el orden de quien lo haya cambiado; si los dos, el de aquí
  const reordered = !same(ids(ours, b), ids(base, o))
  const order = (reordered ? [ours, theirs] : [theirs, ours]).flat().map((item) => item.id)
  return [...new Set(order)]
    .map((id) => merge(b.get(id), o.get(id), t.get(id)))
    .filter((item): item is Item => item !== undefined)
}

/** Junta dos cambios hechos sobre `base`. Si los dos tocan lo mismo, gana `ours`. */
export function merge<T>(base: T, ours: T, theirs: T): T {
  if (same(ours, base)) return theirs
  if (same(theirs, base) || same(ours, theirs)) return ours
  if (isList(base) && isList(ours) && isList(theirs)) return mergeLists(base, ours, theirs) as T
  if (isRecord(base) && isRecord(ours) && isRecord(theirs)) {
    const keys = new Set([...Object.keys(theirs), ...Object.keys(ours)])
    const entries = [...keys].map((key) => [key, merge(base[key], ours[key], theirs[key])])
    return Object.fromEntries(entries.filter(([, value]) => value !== undefined)) as T
  }
  return ours
}
