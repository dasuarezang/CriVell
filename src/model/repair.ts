import { COLUMNS, type Block, type Project } from './schema'

/**
 * Al juntar los cambios de dos pestañas puede quedar un bloque de algo que la otra borró, o más ancho
 * que la hoja. Se arregla eso en vez de descartar todo lo que traía la otra.
 */
export function repair(project: Project): Project {
  const exists = ({ sectionId, entryId }: Block) => {
    if (sectionId === 'header') return entryId === null
    const section = project.sections.find((s) => s.id === sectionId)
    if (!section || entryId === null) return !!section
    return section.kind !== 'summary' && section.entries.some((e) => e.id === entryId)
  }
  let changed = false
  const blocks = project.layout.blocks.flatMap((block) => {
    if (!exists(block)) {
      changed = true
      return []
    }
    if (block.col + block.span <= COLUMNS) return [block]
    changed = true
    return [{ ...block, span: Math.max(3, COLUMNS - block.col), col: Math.min(block.col, 9) }]
  })
  return changed ? { ...project, layout: { ...project.layout, blocks } } : project
}
