import { removePiece, setBackground } from '../model/decor'
import { COLUMNS, type Block, type Project } from '../model/schema'
import { keepInside, photoRatio, type PhotoPosition } from '../render/photo'
import { MIN_MARGIN, PAGE, spanWidth } from '../render/grid'
import { effectiveBlocks, layoutSheet, withNamePlaceholder } from '../render/layout'
import type { Measure } from '../render/measure'
import { blockLines } from '../render/content'

// Todas devuelven el mismo objeto cuando no cambian nada, como las del cuestionario.

const MIN_SPAN = 3

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const hundredths = (value: number) => Math.round(value * 100) / 100

const withBlocks = (project: Project, blocks: Block[]): Project => ({
  ...project,
  layout: { ...project.layout, blocks },
})

/**
 * Los bloques tal y como se ven: lo que la plantilla colocaba pasa a ser propio donde está, para que
 * al mover uno los demás no salten.
 */
function materialize(project: Project, measure: Measure): { blocks: Block[]; pages: number } {
  const { pages } = layoutSheet(withNamePlaceholder(project, '·'), measure)
  const shown = new Map<string, { page: number; y: number }>()
  for (const placed of pages.flat())
    if (!shown.has(placed.id)) shown.set(placed.id, { page: placed.page, y: placed.y })

  const own = new Set(project.layout.blocks.filter((b) => !b.auto).map((b) => b.id))
  const styled = new Map(project.layout.blocks.filter((b) => b.auto).map((b) => [b.id, b]))
  const blocks = effectiveBlocks(project)
    // el retoque de un apartado oculto se guarda para cuando vuelva
    .filter((b) => own.has(b.id) || shown.has(b.id) || styled.has(b.id))
    .map((block) => {
      const at = shown.get(block.id)
      if (!at && !own.has(block.id)) return styled.get(block.id) ?? block
      // el que ya era propio conserva la altura pedida, salvo que haya saltado de página
      if (!at || (own.has(block.id) && block.page === at.page)) return block
      return { ...block, page: at.page, y: hundredths(at.y) }
    })
  return { blocks, pages: pages.length }
}

function change(
  project: Project,
  measure: Measure,
  id: string,
  recipe: (block: Block, pages: number) => Partial<Block>,
  /** El que se suelta gana el empate con otro a la misma altura. */
  first = false,
): Project {
  const { blocks, pages } = materialize(project, measure)
  const block = blocks.find((b) => b.id === id)
  if (!block) return project
  const patch = recipe(block, pages)
  const same = Object.entries(patch).every(
    ([key, value]) => JSON.stringify(block[key as keyof Block]) === JSON.stringify(value),
  )
  if (same) return project
  const next = { ...block, ...patch }
  return withBlocks(
    project,
    first
      ? [next, ...blocks.filter((b) => b !== block)]
      : blocks.map((b) => (b === block ? next : b)),
  )
}

export const moveBlock = (
  project: Project,
  measure: Measure,
  id: string,
  to: { page: number; col: number; y: number; span?: number },
) =>
  change(
    project,
    measure,
    id,
    (block, pages) => {
      const span = clamp(Math.round(to.span ?? block.span), MIN_SPAN, COLUMNS)
      return {
        page: clamp(Math.round(to.page), 0, pages),
        col: clamp(Math.round(to.col), 0, COLUMNS - span),
        span,
        y: hundredths(clamp(to.y, MIN_MARGIN, PAGE.height - MIN_MARGIN)),
      }
    },
    true,
  )

/** `col` es la columna donde queda el borde del que se tira. */
export const resizeBlock = (
  project: Project,
  measure: Measure,
  id: string,
  side: 'left' | 'right',
  col: number,
) =>
  change(project, measure, id, (block) => {
    const end = block.col + block.span
    if (side === 'left') {
      const start = clamp(Math.round(col), 0, end - MIN_SPAN)
      return { col: start, span: end - start }
    }
    return { span: clamp(Math.round(col) + 1 - block.col, MIN_SPAN, COLUMNS - block.col) }
  })

const isPlain = ({ frame, titleAlign, accent }: Block['style']) =>
  !frame && titleAlign === 'left' && accent === null

/**
 * Retocar el aspecto no mueve nada: mientras no se haya colocado nada a mano, solo se guarda el
 * estilo y la posición la sigue poniendo la plantilla.
 */
export function setBlockStyle(
  project: Project,
  measure: Measure,
  id: string,
  patch: Partial<Block['style']>,
): Project {
  const { blocks } = project.layout
  if (blocks.some((b) => !b.auto))
    return change(project, measure, id, (block) => ({ style: { ...block.style, ...patch } }))
  const block = effectiveBlocks(project).find((b) => b.id === id)
  if (!block) return project
  const style = { ...block.style, ...patch }
  if (JSON.stringify(style) === JSON.stringify(block.style)) return project
  const others = blocks.filter((b) => b.id !== id)
  return withBlocks(
    project,
    isPlain(style) ? others : [...others, { ...block, y: 0, auto: true, style }],
  )
}

export const entryBlockId = (sectionId: string, entryId: string) => `${sectionId}:${entryId}`

export function detachEntry(
  project: Project,
  measure: Measure,
  sectionId: string,
  entryId: string,
): Project {
  const section = project.sections.find((s) => s.id === sectionId)
  if (!section || section.kind === 'summary') return project
  if (!section.entries.some((e) => e.id === entryId)) return project
  const id = entryBlockId(sectionId, entryId)
  if (project.layout.blocks.some((b) => b.id === id)) return project
  const { blocks } = materialize(project, measure)
  const from = blocks.findIndex((b) => b.id === sectionId)
  if (from === -1) return project
  const parent = blocks[from]!
  // justo detrás de su apartado y antes que lo que viniera después
  const own: Block = { ...parent, id, entryId, y: hundredths(parent.y + 0.01) }
  const next = withBlocks(project, [...blocks.slice(0, from + 1), own, ...blocks.slice(from + 1)])
  // sin nada dentro, el apartado perdería su título
  const left = blockLines(next, sectionId, null, spanWidth(parent.span), measure)
  return left.length ? next : project
}

export function attachEntry(project: Project, sectionId: string, entryId: string): Project {
  const blocks = project.layout.blocks.filter(
    (b) => !(b.sectionId === sectionId && b.entryId === entryId),
  )
  return blocks.length === project.layout.blocks.length ? project : withBlocks(project, blocks)
}

export function movePhoto(project: Project, measure: Measure, to: PhotoPosition): Project {
  const ratio = photoRatio(project)
  if (!ratio) return project
  const position = keepInside(to, ratio)
  const { photo } = project.layout
  if (JSON.stringify(photo.position) === JSON.stringify(position)) return project
  const { blocks } = materialize(project, measure)
  return { ...project, layout: { ...project.layout, blocks, photo: { ...photo, position } } }
}

/** La hoja como venía: bloques y foto en su sitio, sin piezas, fondo ni hojas de más. */
export function resetLayout(project: Project): Project {
  const { blocks, photo, decor, background, extraPages } = project.layout
  const moved = blocks.length > 0 || !!photo.position
  if (!moved && !decor.length && background.kind === 'template' && !extraPages) return project
  let next = project
  for (const piece of decor) next = removePiece(next, piece.id)
  next = setBackground(next, 'template')
  return {
    ...next,
    layout: { ...next.layout, blocks: [], extraPages: 0, photo: { ...photo, position: null } },
  }
}
