import type { Project } from '../model/schema'
import { sanitize, type FontName } from './measure'
import { themeOf } from './themes'

/** Signos escritos en lo que se imprime que la letra no puede dibujar. */
export function missingChars(project: Project): string[] {
  const { body, nameFont, titleFont } = themeOf(project.template)
  const found = new Set<string>()
  const check = (text: string, font: FontName) => {
    for (const char of sanitize(text, font).missing) found.add(char)
  }
  const visit = (value: unknown, font: FontName, key = '') => {
    if (key === 'id' || key === 'kind' || key === 'logo') return
    if (typeof value === 'string') check(value, font)
    else if (typeof value === 'object' && value !== null)
      for (const [k, v] of Object.entries(value)) visit(v, font, k)
  }
  const { name, headline, ...data } = project.header
  check(name, nameFont)
  check(headline, nameFont === 'hand' ? nameFont : body)
  visit(data, body)
  for (const { title, ...section } of project.sections.filter((s) => s.visible)) {
    check(title, titleFont)
    visit(section, body)
  }
  for (const piece of project.layout.decor) {
    if (piece.kind === 'sticker') check(piece.text, 'hand')
    if (piece.kind === 'text')
      check(piece.text.replace(/\n/g, ' '), piece.font === 'hand' ? 'hand' : body)
  }
  return [...found]
}
