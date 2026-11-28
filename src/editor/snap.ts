import { COLUMNS } from '../model/schema'
import { BLOCK_GAP, columnX, GUTTER, MIN_MARGIN, PAGE, spanWidth, STEP } from '../render/grid'
import type { Placed } from '../render/layout'

export type Guide = { axis: 'x' | 'y'; at: number }

/** Distancia a la que atrae una línea. */
const PULL = 3

const near = (a: number, b: number) => Math.abs(a - b) < 0.01

/** Dónde caería un bloque cuya esquina se está llevando a `point` (mm). */
export function snap(point: { x: number; y: number }, span: number, others: Placed[]) {
  const pitch = spanWidth(1) + GUTTER
  const col = Math.min(COLUMNS - span, Math.max(0, Math.round((point.x - PAGE.margin) / pitch)))

  const targets = [
    PAGE.margin,
    PAGE.height / 2,
    ...others.flatMap((o) => [o.y, o.y + o.h + BLOCK_GAP]),
  ]
  const [closest] = targets
    .filter((t) => Math.abs(t - point.y) < PULL)
    .sort((a, b) => Math.abs(a - point.y) - Math.abs(b - point.y))
  // los pasos se cuentan desde el margen, para que el margen caiga en uno
  const stepped = PAGE.margin + Math.round((point.y - PAGE.margin) / STEP) * STEP
  const y = closest ?? Math.min(PAGE.height - MIN_MARGIN, Math.max(MIN_MARGIN, stepped))

  const guides: Guide[] = []
  if (closest !== undefined) guides.push({ axis: 'y', at: closest })

  const left = columnX(col)
  const right = left + spanWidth(span)
  const edges = [PAGE.margin, PAGE.width - PAGE.margin, ...others.flatMap((o) => [o.x, o.x + o.w])]
  for (const edge of [left, right])
    if (edges.some((e) => near(e, edge))) guides.push({ axis: 'x', at: edge })
  if (near((left + right) / 2, PAGE.width / 2)) guides.push({ axis: 'x', at: PAGE.width / 2 })

  return {
    col,
    y,
    guides: guides.filter(
      (g, i) => guides.findIndex((o) => o.axis === g.axis && near(o.at, g.at)) === i,
    ),
  }
}
