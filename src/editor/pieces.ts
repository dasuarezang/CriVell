import type { Piece, Project } from '../model/schema'
import { layoutSheet, withNamePlaceholder } from '../render/layout'
import { measure } from '../render/measure'

const round = (v: number) => Math.round(v * 100) / 100

/** El apartado sobre el que cae ese punto, y a qué distancia de su esquina. */
export function anchorAt(
  project: Project,
  at: { page: number; x: number; y: number },
): Piece['anchor'] {
  const { pages } = layoutSheet(withNamePlaceholder(project, '·'), measure)
  const block = pages[at.page]?.find(
    (b) => at.x >= b.x && at.x <= b.x + b.w && at.y >= b.y && at.y <= b.y + b.h,
  )
  return block ? { block: block.id, dx: round(at.x - block.x), dy: round(at.y - block.y) } : null
}
