import { CURRENT_VERSION, projectSchema, type Project } from './schema'

export type Migration = (data: Record<string, unknown>) => Record<string, unknown>

// migrations[n] convierte la versión n en la n + 1
const MIGRATIONS: Record<number, Migration> = {
  // la 2 añade las piezas sueltas, el fondo, las hojas de más y el estilo de la hoja libre
  1: (data) => ({
    ...data,
    layout: {
      ...(data.layout as object),
      decor: [],
      background: { kind: 'template', assetId: null },
      extraPages: 0,
      artStyle: 'notebook',
    },
  }),
}

type Parsed = { ok: true; project: Project } | { ok: false; reason: 'invalid' | 'newer' }

const INVALID: Parsed = { ok: false, reason: 'invalid' }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function parseProject(
  raw: unknown,
  migrations: Record<number, Migration> = MIGRATIONS,
  target: number = CURRENT_VERSION,
): Parsed {
  if (!isRecord(raw) || !Number.isInteger(raw.schemaVersion)) return INVALID
  let version = raw.schemaVersion as number
  if (version > target) return { ok: false, reason: 'newer' }

  let data = raw
  try {
    for (; version < target; version += 1) {
      const step = migrations[version]
      if (!step) return INVALID
      data = { ...step(data), schemaVersion: version + 1 }
    }
  } catch {
    return INVALID
  }

  const result = projectSchema.safeParse(data)
  return result.success ? { ok: true, project: result.data } : INVALID
}
