import type { SectionKind } from '../../model/schema'

export type EntryKind = Exclude<SectionKind, 'summary'>

export type Field = {
  key: string
  type: 'text' | 'area' | 'list' | 'period' | 'date' | 'roles' | 'quote'
}

const text = (key: string): Field => ({ key, type: 'text' })
const area = (key: string): Field => ({ key, type: 'area' })
const list = (key: string): Field => ({ key, type: 'list' })
const period: Field = { key: 'period', type: 'period' }
const date: Field = { key: 'date', type: 'date' }

const position: Field[] = [
  text('organization'),
  text('location'),
  { key: 'roles', type: 'roles' },
  { key: 'quote', type: 'quote' },
]

/** Qué se pregunta en cada tipo de apartado; el primer campo da nombre a la entrada. */
export const FIELDS: Record<EntryKind, Field[]> = {
  experience: position,
  volunteering: position,
  education: [text('degree'), text('school'), period, text('details'), list('highlights')],
  projects: [text('title'), period, list('tags'), list('bullets'), text('link')],
  skills: [text('name'), list('items')],
  languages: [text('name'), text('level')],
  certifications: [text('title'), text('issuer'), date],
  publications: [text('title'), text('venue'), date, text('link')],
  awards: [text('title'), text('issuer'), date, area('description')],
  custom: [text('title'), area('body')],
}

/** El nombre con el que se reconoce una entrada; vacío si aún no tiene. */
export function entryName(kind: EntryKind, entry: Record<string, unknown>): string {
  const first = entry[FIELDS[kind][0]!.key]
  return typeof first === 'string' ? first.trim() : ''
}
