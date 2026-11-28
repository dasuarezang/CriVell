import type { Project, Section } from './schema'

export const setHeaderName = (project: Project, name: string): Project => ({
  ...project,
  header: { ...project.header, name },
})

const mapSection = (project: Project, sectionId: string, change: (s: Section) => Section) => ({
  ...project,
  sections: project.sections.map((s) => (s.id === sectionId ? change(s) : s)),
})

export const setSectionVisible = (project: Project, sectionId: string, visible: boolean) =>
  mapSection(project, sectionId, (s) => ({ ...s, visible }))

export function moveSection(project: Project, from: number, to: number): Project {
  const inRange = (i: number) => i >= 0 && i < project.sections.length
  if (from === to || !inRange(from) || !inRange(to)) return project
  const sections = [...project.sections]
  sections.splice(to, 0, ...sections.splice(from, 1))
  return { ...project, sections }
}

export function removeEntry(project: Project, sectionId: string, entryId: string): Project {
  const next = mapSection(project, sectionId, (s) =>
    s.kind === 'summary'
      ? s
      : ({ ...s, entries: s.entries.filter((e) => e.id !== entryId) } as Section),
  )
  const blocks = next.layout.blocks.filter(
    (b) => !(b.sectionId === sectionId && b.entryId === entryId),
  )
  return { ...next, layout: { ...next.layout, blocks } }
}
