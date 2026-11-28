import type { Project } from '../model/schema'

const FIXED = [
  'template',
  'start',
  'name',
  'headline',
  'contact',
  'links',
  'summary',
  'photo',
  'sections',
] as const

export const sectionScreen = (sectionId: string) => `s-${sectionId}`

/** Las preguntas en orden; una por cada apartado que se va a ver. */
export const screenList = (project: Project): string[] => [
  ...FIXED,
  ...project.sections
    .filter((s) => s.visible && s.kind !== 'summary')
    .map((s) => sectionScreen(s.id)),
  'download',
]

const LAST = 'crivell.screen'

export function lastScreen(): string | null {
  try {
    return localStorage.getItem(LAST)
  } catch {
    return null
  }
}

export function rememberScreen(screen: string) {
  try {
    localStorage.setItem(LAST, screen)
  } catch {
    // sin almacenamiento, se vuelve al nombre
  }
}
