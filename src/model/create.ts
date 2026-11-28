import { CURRENT_VERSION, type Project, type Section } from './schema'

const KINDS = [
  'summary',
  'experience',
  'education',
  'projects',
  'skills',
  'languages',
  'certifications',
  'publications',
  'volunteering',
  'awards',
] as const

const VISIBLE_AT_START = new Set<string>(KINDS.slice(0, 6))

function emptySection(kind: (typeof KINDS)[number]): Section {
  // un apartado de cada tipo: el propio tipo sirve de id estable
  const base = { id: kind, visible: VISIBLE_AT_START.has(kind), title: '' }
  return kind === 'summary' ? { ...base, kind, text: '' } : { ...base, kind, entries: [] }
}

export function createProject(language: Project['cvLanguage'] = 'es'): Project {
  return {
    schemaVersion: CURRENT_VERSION,
    id: crypto.randomUUID(),
    cvType: 'general',
    pack: 'generic',
    template: 'ats',
    cvLanguage: language,
    header: { name: '', headline: '', location: '', email: '', phone: '', links: [] },
    sections: KINDS.map(emptySection),
    layout: {
      blocks: [],
      photo: { assetId: null, visible: false, page: 0, x: 160, y: 15, width: 35, rotation: 0 },
    },
    assets: {},
  }
}
