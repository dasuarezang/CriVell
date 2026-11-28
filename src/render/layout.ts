import type { Block, Project } from '../model/schema'
import { blockLines } from './ats'
import { BLOCK_GAP, columnX, MIN_MARGIN, PAGE, spanWidth } from './grid'
import type { Measure } from './measure'
import type { Item, Line } from './types'

const BOTTOM = PAGE.height - PAGE.margin
const ROOM = BOTTOM - PAGE.margin

type Box = {
  id: string
  page: number
  col: number
  span: number
  y: number
  height: number
  /** Aire que se deja debajo. */
  gap?: number
  /** Altos de cada fila, para poder repartir lo que no cabe en una página. */
  rows?: number[]
}

/** Dónde queda cada caja; si se reparte, un trozo por página con sus filas `from`..`to`. */
type Spot = { id: string; page: number; y: number; from: number; to: number }

type Taken = { page: number; col: number; span: number; bottom: number }

export function resolve(boxes: Box[]): Spot[] {
  const taken: Taken[] = []
  const spots: Spot[][] = boxes.map(() => [])
  const order = boxes
    .map((box, index) => ({ box, index }))
    .sort((a, b) => a.box.page - b.box.page || a.box.y - b.box.y || a.index - b.index)

  for (const { box, index } of order) {
    const rows = box.rows ?? [box.height]
    const split = box.height > ROOM && rows.length > 1
    // lo más alto que se puede empezar en una página sin pisar a nadie
    const top = (page: number, wanted: number) =>
      Math.max(
        wanted,
        ...taken
          .filter((t) => t.page === page && t.col < box.col + box.span && box.col < t.col + t.span)
          .map((t) => t.bottom),
      )

    let page = box.page
    let y = top(page, Math.max(box.y, MIN_MARGIN))
    let from = 0
    while (from < rows.length) {
      let to = from
      let height = 0
      while (to < rows.length && y + height + rows[to]! <= BOTTOM) height += rows[to++]!
      if (to < rows.length && !(split && to > from)) {
        // entero o nada; solo se reparte lo que no cabe en ninguna página
        if (y > PAGE.margin) {
          page += 1
          y = top(page, PAGE.margin)
          continue
        }
        // ni así: se queda aunque sobresalga
        to = rows.length
        height = rows.slice(from).reduce((a, b) => a + b, 0)
      }
      spots[index]!.push({ id: box.id, page, y, from, to })
      taken.push({ page, col: box.col, span: box.span, bottom: y + height + (box.gap ?? 0) })
      from = to
      if (from < rows.length) {
        page += 1
        y = top(page, PAGE.margin)
      }
    }
  }
  return spots.flat()
}

/** Los bloques de la persona más los que aún no ha tocado. */
export function effectiveBlocks(project: Project): Block[] {
  const own = project.layout.blocks
  const have = new Set(own.map((b) => b.id))
  const page = Math.max(0, ...own.map((b) => b.page))
  const y = Math.max(PAGE.margin, ...own.filter((b) => b.page === page).map((b) => b.y + 1))
  const missing = ['header', ...project.sections.map((s) => s.id)]
    .filter((id) => !have.has(id))
    .map((id): Block => ({
      id,
      sectionId: id,
      entryId: null,
      page,
      col: 0,
      span: 12,
      y,
      style: { frame: false, titleAlign: 'left', accent: null },
    }))
  return [...own, ...missing]
}

export type Placed = {
  id: string
  sectionId: string
  entryId: string | null
  page: number
  col: number
  span: number
  x: number
  y: number
  w: number
  h: number
  items: Item[]
}

const total = (lines: Line[]) => lines.reduce((sum, line) => sum + line.height, 0)

function move(item: Item, x: number, y: number): Item {
  if (item.kind === 'line')
    return { ...item, x1: item.x1 + x, y1: item.y1 + y, x2: item.x2 + x, y2: item.y2 + y }
  return { ...item, x: item.x + x, y: item.y + y }
}

/** En pantalla, una hoja sin cabecera enseña el hueco del nombre; nunca llega al PDF. */
export function withNamePlaceholder(project: Project, name: string): Project {
  const { header } = project
  const empty = [
    header.name,
    header.headline,
    header.location,
    header.email,
    header.phone,
    ...header.links.map((l) => l.label + l.url),
  ].every((value) => !value.trim())
  return empty ? { ...project, header: { ...header, name } } : project
}

export function layoutSheet(project: Project, measure: Measure): { pages: Placed[][] } {
  const hidden = new Set(project.sections.filter((s) => !s.visible).map((s) => s.id))
  const contents = effectiveBlocks(project)
    .filter((block) => !hidden.has(block.sectionId))
    .map((block) => ({
      block,
      lines: blockLines(project, block.sectionId, block.entryId, spanWidth(block.span), measure),
    }))
    .filter(({ lines }) => lines.length > 0)

  const spots = resolve(
    contents.map(({ block, lines }) => ({
      ...block,
      height: total(lines),
      rows: lines.map((line) => line.height),
      gap: BLOCK_GAP,
    })),
  )

  const byId = new Map(contents.map((c) => [c.block.id, c]))
  // sin páginas en blanco entre medias
  const used = [...new Set(spots.map((s) => s.page))].sort((a, b) => a - b)
  const pages: Placed[][] = used.map(() => [])

  for (const spot of spots) {
    const { block, lines } = byId.get(spot.id)!
    const x = columnX(block.col)
    const page = used.indexOf(spot.page)
    const own = lines.slice(spot.from, spot.to)
    let offset = spot.y
    const items = own.flatMap((line) => {
      const moved = line.items.map((item) => move(item, x, offset))
      offset += line.height
      return moved
    })
    pages[page]!.push({
      id: block.id,
      sectionId: block.sectionId,
      entryId: block.entryId,
      page,
      col: block.col,
      span: block.span,
      x,
      y: spot.y,
      w: spanWidth(block.span),
      h: total(own),
      items,
    })
  }
  // orden de lectura: de arriba abajo y, a igual altura, de izquierda a derecha
  for (const blocks of pages) blocks.sort((a, b) => a.y - b.y || a.x - b.x)

  return { pages: pages.length ? pages : [[]] }
}
