import type { Project, Section } from '../model/schema'
import { blockLines } from '../render/content'
import { MIN_MARGIN, PAGE } from '../render/grid'
import { measure } from '../render/measure'

/** Para saber si hay algo que imprimir el ancho da igual. */
const TEXT_WIDTH = PAGE.width - 2 * MIN_MARGIN

type Period = { start: string; end: string; text: string }

// un texto propio sustituye a las fechas, así que las fechas no se ven
const period = (value: Period): Period =>
  value.text.trim() ? { start: '', end: '', text: value.text } : value

function shown(section: Section): Section | null {
  const { id, visible } = section
  if (!visible) {
    // los de serie se quedan vacíos para poder volver a usarlos; los propios desaparecen
    if (section.kind === 'custom') return null
    const empty = { id, visible, title: '' }
    return section.kind === 'summary'
      ? { ...empty, kind: 'summary', text: '' }
      : { ...empty, kind: section.kind, entries: [] }
  }
  switch (section.kind) {
    case 'experience':
    case 'volunteering':
      return {
        ...section,
        entries: section.entries.map((e) => ({
          ...e,
          logo: null,
          roles: e.roles.map((r) => ({ ...r, period: period(r.period) })),
          quote: e.quote?.text.trim() ? e.quote : null,
        })),
      }
    case 'education':
      return {
        ...section,
        entries: section.entries.map((e) => ({ ...e, logo: null, period: period(e.period) })),
      }
    case 'projects':
      return {
        ...section,
        entries: section.entries.map((e) => ({ ...e, period: period(e.period) })),
      }
    case 'certifications':
      return { ...section, entries: section.entries.map((e) => ({ ...e, logo: null })) }
    default:
      return section
  }
}

/** El mismo CV sin nada que no salga en la hoja: es lo que puede viajar a una empresa. */
export function onlyVisible(project: Project): Project {
  const sections = project.sections.flatMap((section) => {
    const kept = shown(section)
    if (!kept) return []
    // el título solo se imprime si debajo hay algo: lo decide quien dibuja la hoja
    const printed = blockLines(project, section.id, null, TEXT_WIDTH, measure).length > 0
    return printed ? [kept] : [{ ...kept, title: '' }]
  })
  const visible = new Set(['header', ...sections.filter((s) => s.visible).map((s) => s.id)])
  const { blocks, photo } = project.layout
  const asset = photo.visible && photo.assetId ? project.assets[photo.assetId] : undefined
  return {
    ...project,
    sections,
    layout: {
      blocks: blocks.filter((b) => visible.has(b.sectionId)),
      photo: asset ? photo : { assetId: null, visible: false, position: null },
    },
    // solo la foto que se ve: los logotipos todavía no se pintan
    assets: asset && photo.assetId ? { [photo.assetId]: asset } : {},
  }
}
