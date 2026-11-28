import { updatePiece } from '../model/decor'
import type { Piece, Project } from '../model/schema'
import { PAGE } from '../render/grid'
import { layoutSheet, withNamePlaceholder } from '../render/layout'
import { measure } from '../render/measure'
import { pieceArea, type PlacedPiece } from '../render/pieces'

const round = (v: number) => Math.round(v * 100) / 100
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

type At = { page: number; x: number; y: number }

/** El apartado sobre el que cae ese punto, y a qué distancia de su esquina. */
export function anchorAt(project: Project, at: At): Piece['anchor'] {
  const { pages } = layoutSheet(withNamePlaceholder(project, '·'), measure)
  const block = pages[at.page]?.find(
    (b) => at.x >= b.x && at.x <= b.x + b.w && at.y >= b.y && at.y <= b.y + b.h,
  )
  return block ? { block: block.id, dx: round(at.x - block.x), dy: round(at.y - block.y) } : null
}

const GRID = 2
/** A estas distancias del centro de la hoja o de los márgenes, la pieza se pega a ellos. */
const PULL = 2.5

/** Con el imán, de 2 en 2 mm y atraída por el centro de la hoja y los márgenes. */
export function snapPiece(x: number, y: number, w: number): { x: number; y: number } {
  const edges = [PAGE.width / 2, PAGE.margin + w / 2, PAGE.width - PAGE.margin - w / 2]
  const near = edges.find((edge) => Math.abs(x - edge) <= PULL)
  const grid = (v: number) => Math.round(v / GRID) * GRID
  return { x: near ?? grid(x), y: grid(y) }
}

/** Deja la pieza en un sitio de la hoja, pegada al apartado que tenga debajo. */
export function placePiece(project: Project, id: string, at: At): Project {
  const x = round(clamp(at.x, 0, PAGE.width))
  const y = round(clamp(at.y, 0, PAGE.height))
  const to = { page: at.page, x, y }
  return updatePiece(project, id, { ...to, anchor: anchorAt(project, to) })
}

function distance(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const [dx, dy] = [bx - ax, by - ay]
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

/** La pieza que toca la goma: la de más arriba. En un dibujo cuenta el trazo, no su recuadro. */
export function pieceAt(pieces: PlacedPiece[], at: At): string | null {
  const touched = [...pieces].reverse().find((placed) => {
    if (placed.page !== at.page) return false
    const { piece, cx, cy, rotation } = placed
    if (piece.kind !== 'stroke') {
      const area = pieceArea(placed)
      return at.x >= area.left && at.x <= area.right && at.y >= area.top && at.y <= area.bottom
    }
    const angle = (-rotation * Math.PI) / 180
    const [dx, dy] = [at.x - cx, at.y - cy]
    const px = (dx * Math.cos(angle) - dy * Math.sin(angle)) / piece.scale
    const py = (dx * Math.sin(angle) + dy * Math.cos(angle)) / piece.scale
    const reach = piece.width / 2 + 2
    const p = piece.points
    for (let i = 0; i + 1 < p.length; i += 2) {
      const j = i + 3 < p.length ? i + 2 : i
      if (distance(px, py, p[i]!, p[i + 1]!, p[j]!, p[j + 1]!) <= reach) return true
    }
    return false
  })
  return touched?.id ?? null
}
