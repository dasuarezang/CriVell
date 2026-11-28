/** Los packs son datos (src/packs/*.json): aquí solo se aplican al CV. */
import generic from '../packs/generic.json'
import telecom from '../packs/telecom.json'
import { hasContent, setCvType } from './operations'
import type { Project, Section } from './schema'

type Lang = Project['cvLanguage']
type Words = Record<Lang, string>
export type Advice = { tip: Words; example: Words }

type Pack = {
  sections: { id: string; after: string; visibleFor: string[]; title: Words }[]
  advice: Record<string, Advice>
  profiles: Record<string, Record<string, Advice>>
}

const PACKS: Record<Project['pack'], Pack> = { generic, telecom }

/** «Teleco» o «telecomunicaciones», o electrónica como estudios u oficio: no «comercio electrónico». */
const TELECOM = [
  /\bteleco(s|m|ms|mmunications?|municaci[oó]n(es)?|municacions?)?(?![a-zà-ú])/i,
  /\belectronics\b/i,
  /^\s*electr[oóò]nica\b/i,
  /(ingenier|enginyer|grado|grau|m[aá]ster|t[eé]cnic|t[èe]cnic|doctor)[^,.]*electr[oóò]ni/i,
]
export const soundsTelecom = (text: string) => TELECOM.some((pattern) => pattern.test(text))

/** El consejo más ajustado que haya: perfil, pack y, si no, el general. */
export function adviceFor(project: Project, key: string): Advice | undefined {
  const pack = PACKS[project.pack]
  return pack.profiles[project.cvType]?.[key] ?? pack.advice[key] ?? generic.advice[key as 'custom']
}

/** Coloca los apartados del pack tras el suyo y los enseña a quien suele usarlos. */
function arrange(project: Project): Project {
  const wanted = PACKS[project.pack].sections
  let sections = project.sections.filter((s) => !wanted.some((w) => w.id === s.id))
  // al revés: así los que van tras el mismo apartado quedan en el orden del pack
  for (const spec of [...wanted].reverse()) {
    const found = project.sections.find((s) => s.id === spec.id)
    const section: Section = found ?? {
      id: spec.id,
      kind: 'custom',
      visible: false,
      title: spec.title[project.cvLanguage],
      entries: [],
    }
    const visible = spec.visibleFor.includes(project.cvType) || hasContent(section)
    const after = sections.findIndex((s) => s.id === spec.after)
    sections = sections.toSpliced(after === -1 ? sections.length : after + 1, 0, {
      ...section,
      visible,
    })
  }
  return { ...project, sections }
}

export function setPack(project: Project, pack: Project['pack']): Project {
  if (project.pack === pack) return project
  // del pack anterior se queda lo que tenga algo escrito
  const old = new Set(PACKS[project.pack].sections.map((s) => s.id))
  const gone = new Set(
    project.sections.filter((s) => old.has(s.id) && !hasContent(s)).map((s) => s.id),
  )
  const blocks = project.layout.blocks.filter((b) => !gone.has(b.sectionId))
  return arrange({
    ...project,
    pack,
    sections: project.sections.filter((s) => !gone.has(s.id)),
    layout: { ...project.layout, blocks },
  })
}

export function chooseProfile(project: Project, cvType: Project['cvType']): Project {
  const typed = setCvType(project, cvType)
  return typed === project ? project : arrange(typed)
}

/** Los títulos puestos por el pack cambian con el idioma del CV; los escritos a mano, no. */
export function retitle(sections: Section[], from: Lang, to: Lang): Section[] {
  const specs = Object.values(PACKS).flatMap((p) => p.sections)
  return sections.map((section) => {
    const spec = specs.find((s) => s.id === section.id)
    return spec && section.title === spec.title[from]
      ? { ...section, title: spec.title[to] }
      : section
  })
}
