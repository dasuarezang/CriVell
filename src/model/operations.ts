import { jpegSize, keepInside } from '../render/photo'
import { newId } from './ids'
import { retitle } from './packs'
import type { Project, Section, SectionKind } from './schema'

// Todas devuelven el mismo objeto cuando no cambian nada: así no ensucian el deshacer.

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function changes<T extends object>(target: T, patch: Partial<T>) {
  return Object.entries(patch).some(([key, value]) => !equal(target[key as keyof T], value))
}

type Header = Project['header']

export const setHeader = (project: Project, patch: Partial<Omit<Header, 'links'>>): Project =>
  changes<Header>(project.header, patch)
    ? { ...project, header: { ...project.header, ...patch } }
    : project

export const setLinks = (project: Project, links: Header['links']): Project =>
  equal(project.header.links, links)
    ? project
    : { ...project, header: { ...project.header, links } }

function mapSection(project: Project, sectionId: string, change: (s: Section) => Section): Project {
  let changed = false
  const sections = project.sections.map((s) => {
    if (s.id !== sectionId) return s
    const next = change(s)
    changed ||= next !== s
    return next
  })
  return changed ? { ...project, sections } : project
}

export const setSectionVisible = (project: Project, sectionId: string, visible: boolean) =>
  mapSection(project, sectionId, (s) => (s.visible === visible ? s : { ...s, visible }))

export const setSectionTitle = (project: Project, sectionId: string, title: string) =>
  mapSection(project, sectionId, (s) => (s.title === title ? s : { ...s, title }))

export const setSummary = (project: Project, text: string) =>
  mapSection(project, 'summary', (s) =>
    s.kind !== 'summary' || s.text === text ? s : { ...s, text },
  )

export function moveSection(project: Project, from: number, to: number): Project {
  const inRange = (i: number) => i >= 0 && i < project.sections.length
  if (from === to || !inRange(from) || !inRange(to)) return project
  const sections = [...project.sections]
  sections.splice(to, 0, ...sections.splice(from, 1))
  return { ...project, sections }
}

type Entry = { id: string }

const mapEntries = (project: Project, sectionId: string, change: (e: Entry[]) => Entry[]) =>
  mapSection(project, sectionId, (s) => {
    if (s.kind === 'summary') return s
    const entries = change(s.entries)
    return entries === s.entries ? s : ({ ...s, entries } as Section)
  })

const period = () => ({ start: '', end: '', text: '' })
export const emptyRole = () => ({ id: newId(), title: '', period: period(), bullets: [] })
const position = () => ({
  organization: '',
  logo: null,
  location: '',
  roles: [emptyRole()],
  quote: null,
})

const EMPTY: Record<Exclude<SectionKind, 'summary'>, () => object> = {
  experience: position,
  volunteering: position,
  education: () => ({
    degree: '',
    school: '',
    logo: null,
    period: period(),
    details: '',
    highlights: [],
  }),
  projects: () => ({ title: '', period: period(), tags: [], bullets: [], link: '' }),
  skills: () => ({ name: '', items: [] }),
  languages: () => ({ name: '', level: '' }),
  certifications: () => ({ title: '', issuer: '', logo: null, date: '' }),
  publications: () => ({ title: '', venue: '', date: '', link: '' }),
  awards: () => ({ title: '', issuer: '', date: '', description: '' }),
  custom: () => ({ title: '', body: '' }),
}

export function addEntry(
  project: Project,
  sectionId: string,
): { project: Project; entryId: string } {
  const entryId = newId()
  const section = project.sections.find((s) => s.id === sectionId)
  if (!section || section.kind === 'summary') return { project, entryId }
  const entry = { id: entryId, ...EMPTY[section.kind]() }
  return { project: mapEntries(project, sectionId, (e) => [...e, entry]), entryId }
}

export const updateEntry = (
  project: Project,
  sectionId: string,
  entryId: string,
  patch: Record<string, unknown>,
) =>
  mapEntries(project, sectionId, (entries) => {
    const found = entries.find((e) => e.id === entryId)
    if (!found || !changes<Record<string, unknown>>(found, patch)) return entries
    return entries.map((e) => (e === found ? { ...e, ...patch } : e))
  })

export const moveEntry = (project: Project, sectionId: string, from: number, to: number) =>
  mapEntries(project, sectionId, (entries) => {
    const inRange = (i: number) => i >= 0 && i < entries.length
    if (from === to || !inRange(from) || !inRange(to)) return entries
    const next = [...entries]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  })

/** Quita las imágenes que ya no usa nadie. */
function prune(project: Project): Project {
  const { photo, background, decor } = project.layout
  const used = new Set([photo.assetId, background.assetId])
  for (const d of decor) if (d.kind === 'image') used.add(d.assetId)
  for (const s of project.sections)
    if (s.kind !== 'summary') for (const e of s.entries) if ('logo' in e) used.add(e.logo)
  const entries = Object.entries(project.assets)
  const kept = entries.filter(([id]) => used.has(id))
  return kept.length === entries.length ? project : { ...project, assets: Object.fromEntries(kept) }
}

/** Pone, cambia o quita el logotipo de una entrada. */
export function setEntryLogo(
  project: Project,
  sectionId: string,
  entryId: string,
  asset: Project['assets'][string] | null,
): Project {
  const assetId = asset ? newId() : null
  const next = updateEntry(project, sectionId, entryId, { logo: assetId })
  if (next === project) return project
  return prune(asset ? { ...next, assets: { ...next.assets, [assetId!]: asset } } : next)
}

export function removeEntry(project: Project, sectionId: string, entryId: string): Project {
  const next = mapEntries(project, sectionId, (entries) =>
    entries.some((e) => e.id === entryId) ? entries.filter((e) => e.id !== entryId) : entries,
  )
  if (next === project) return project
  const blocks = next.layout.blocks.filter(
    (b) => !(b.sectionId === sectionId && b.entryId === entryId),
  )
  return prune({ ...next, layout: { ...next.layout, blocks } })
}

export function addCustomSection(project: Project): { project: Project; sectionId: string } {
  const sectionId = newId()
  const section: Section = {
    id: sectionId,
    kind: 'custom',
    visible: true,
    title: '',
    entries: [],
  }
  return { project: { ...project, sections: [...project.sections, section] }, sectionId }
}

// qué apartados salen y en qué orden según a qué se dedica la persona
const PROFILES: Record<Project['cvType'], SectionKind[]> = {
  general: ['summary', 'experience', 'education', 'projects', 'skills', 'languages'],
  student: [
    'summary',
    'education',
    'projects',
    'experience',
    'skills',
    'languages',
    'volunteering',
  ],
  phd: [
    'summary',
    'education',
    'publications',
    'projects',
    'experience',
    'skills',
    'languages',
    'awards',
  ],
  industry: [
    'summary',
    'experience',
    'skills',
    'education',
    'projects',
    'certifications',
    'languages',
  ],
  faculty: [
    'summary',
    'experience',
    'publications',
    'education',
    'projects',
    'awards',
    'languages',
  ],
}

export const hasContent = (s: Section) =>
  s.kind === 'summary' ? s.text.trim() !== '' : s.entries.length > 0

export function setCvType(project: Project, cvType: Project['cvType']): Project {
  if (project.cvType === cvType) return project
  const order = PROFILES[cvType]
  const rank = (s: Section) => {
    const i = order.indexOf(s.kind)
    return i === -1 ? order.length : i
  }
  const sections = project.sections
    .map((s) => ({ ...s, visible: order.includes(s.kind) || hasContent(s) }))
    .sort((a, b) => rank(a) - rank(b))
  return { ...project, cvType, sections }
}

export const setCvLanguage = (project: Project, cvLanguage: Project['cvLanguage']): Project =>
  project.cvLanguage === cvLanguage
    ? project
    : {
        ...project,
        cvLanguage,
        sections: retitle(project.sections, project.cvLanguage, cvLanguage),
      }

/** Cambiar de hoja no toca nada más: el contenido y lo movido siguen igual. */
export const setTemplate = (project: Project, template: Project['template']): Project =>
  project.template === template ? project : { ...project, template }

type Photo = Project['layout']['photo']

const withPhoto = (project: Project, photo: Photo): Project => ({
  ...project,
  layout: { ...project.layout, photo },
})

/** Pone, cambia o quita la foto; la anterior no se queda guardada. */
export function setPhoto(project: Project, asset: Project['assets'][string] | null): Project {
  const { photo } = project.layout
  if (!asset && !photo.assetId) return project
  const assets = { ...project.assets }
  if (photo.assetId) delete assets[photo.assetId]
  if (!asset)
    return { ...withPhoto(project, { assetId: null, visible: false, position: null }), assets }
  const assetId = newId()
  assets[assetId] = asset
  // la nueva puede tener otra forma: donde estaba la anterior podría salirse de la hoja
  const size = jpegSize(asset.data)
  const position =
    photo.position && size ? keepInside(photo.position, size.height / size.width) : photo.position
  return { ...withPhoto(project, { assetId, visible: true, position }), assets }
}

export const setPhotoVisible = (project: Project, visible: boolean): Project =>
  project.layout.photo.visible === visible || !project.layout.photo.assetId
    ? project
    : withPhoto(project, { ...project.layout.photo, visible })

export const sendPhotoHome = (project: Project): Project =>
  project.layout.photo.position
    ? withPhoto(project, { ...project.layout.photo, position: null })
    : project
