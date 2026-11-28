import type { Project } from '../model/schema'
import { sanitize } from './measure'

/** Signos escritos en lo que se imprime que la letra no puede dibujar. */
export function missingChars(project: Project): string[] {
  const found = new Set<string>()
  const visit = (value: unknown, key = '') => {
    if (key === 'id' || key === 'kind' || key === 'logo') return
    if (typeof value === 'string')
      for (const char of sanitize(value, 'regular').missing) found.add(char)
    else if (typeof value === 'object' && value !== null)
      for (const [k, v] of Object.entries(value)) visit(v, k)
  }
  visit(project.header)
  visit(project.sections.filter((s) => s.visible))
  return [...found]
}
