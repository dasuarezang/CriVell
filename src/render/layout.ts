import type { Block, Project } from '../model/schema'
import { contrastRatio } from '../design/contrast'
import { backgroundItems, PAPER } from './backgrounds'
import { blockLines } from './content'
import { pieceArea, placePieces, seeThrough, type PlacedPiece } from './pieces'
import { BLOCK_GAP, columnX, MIN_MARGIN, PAGE, spanWidth } from './grid'
import { PT_TO_MM, type Measure } from './measure'
import { homePosition, photoRatio, photoFrame } from './photo'
import { themeFor } from './themes'
import { outline, type Item, type Line } from './types'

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

/** Aire entre el recuadro y el texto. */
const PAD = 2

/** Los bloques de la persona más los que aún no ha tocado. */
export function effectiveBlocks(project: Project): Block[] {
  const own = project.layout.blocks.filter((b) => !b.auto)
  const styles = new Map(project.layout.blocks.map((b) => [b.id, b.style]))
  const theme = themeFor(project)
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
      ...theme.column(id),
      y,
      style: styles.get(id) ?? { frame: false, titleAlign: 'left', accent: null },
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

export type PlacedPhoto = {
  /** Con marco blanco y cinta, como pegada en el cuaderno. */
  frame?: true
  page: number
  x: number
  y: number
  w: number
  h: number
  rotation: number
}

export type Warning = 'photo-covers-text' | 'decor-covers-text' | 'low-contrast'

type Area = { left: number; right: number; top: number; bottom: number }

/** Si algún texto queda debajo de esas zonas, aunque sea en parte. */
function covers(areas: Area[], blocks: Placed[], measure: Measure) {
  return blocks
    .flatMap((b) => b.items)
    .some(
      (item) =>
        item.kind === 'text' &&
        areas.some(
          (area) =>
            item.x < area.right &&
            area.left < item.x + measure(item.text, item.font, item.size) &&
            item.y - item.size * PT_TO_MM * 0.75 < area.bottom &&
            area.top < item.y,
        ),
    )
}

/** Texto que sobre el fondo elegido se leerá mal. Sobre una imagen no se puede saber: se avisa. */
function faint(project: Project, pages: Placed[][], pieces: PlacedPiece[]) {
  const kind = project.layout.background.kind
  const loose = pieces.flatMap((p) =>
    p.piece.kind === 'text' || (p.piece.kind === 'sticker' && p.piece.name === 'underline')
      ? p.items.flatMap((i) => (i.kind === 'text' ? [i.color] : []))
      : [],
  )
  // sobre el papel de la hoja, el texto del CV ya se lee: solo se mira lo añadido
  if (kind === 'template') {
    const [first] = themeFor(project).page()
    const full = first?.kind === 'rect' && first.w === PAGE.width && first.h === PAGE.height
    const paper = full ? first.color : '#ffffff'
    return loose.some((color) => contrastRatio(color, paper) < 4.5)
  }
  const paper = PAPER[kind]
  const texts = [
    ...pages
      .flat()
      .flatMap((b) => (b.id === 'header' && themeFor(project).header.band ? [] : b.items)),
  ].flatMap((i) => (i.kind === 'text' ? [i.color] : []))
  texts.push(...loose)
  if (!paper) return texts.length > 0
  return texts.some((color) => contrastRatio(color, paper) < 4.5)
}

/** Lo que tapa la foto ya girada: ella y, si va pegada en el cuaderno, su marco y su cinta. */
function photoAreas(photo: PlacedPhoto) {
  const { w, h } = photo
  const frame = photo.frame ? photoFrame(w, h) : null
  const rects = frame ? [...frame.behind, ...frame.above] : [{ x: -w / 2, y: -h / 2, w, h }]
  const angle = (photo.rotation * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return rects.map((r) => {
    const corners = [
      [r.x, r.y],
      [r.x + r.w, r.y],
      [r.x, r.y + r.h],
      [r.x + r.w, r.y + r.h],
    ] as const
    const xs = corners.map(([x, y]) => photo.x + w / 2 + x * cos - y * sin)
    const ys = corners.map(([x, y]) => photo.y + h / 2 + x * sin + y * cos)
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    }
  })
}

/** Lo que la franja sobresale por debajo de los datos cuando va de lado a lado. */
const BAND_FOOT = 5
const BAND_PAD = 3

/** La franja llega a los bordes de la hoja si el nombre sigue arriba del todo y a lo ancho. */
const spans = (block: Block) =>
  block.col === 0 && block.span === 12 && block.page === 0 && block.y <= PAGE.margin + 1

export function layoutSheet(
  project: Project,
  measure: Measure,
): {
  pages: Placed[][]
  /** Lo que va debajo de cada hoja: fondo de la plantilla y franjas. */
  backgrounds: Item[][]
  photo: PlacedPhoto | null
  /** Dibujos, pegatinas, textos e imágenes sueltos. */
  pieces: PlacedPiece[]
  warnings: Warning[]
} {
  const theme = themeFor(project)
  const ratio = photoRatio(project)
  const stored = project.layout.photo.position
  const at = stored ?? homePosition(ratio ?? 1, theme.photo)
  // en su sitio de plantilla, los datos le dejan hueco: al lado o debajo
  const room = ratio && !stored ? { width: at.width, height: at.width * ratio } : null
  const hidden = new Set(project.sections.filter((s) => !s.visible).map((s) => s.id))
  const contents = effectiveBlocks(project)
    .filter((block) => !hidden.has(block.sectionId))
    .map((block) => {
      const header = block.id === 'header'
      const banded = header && !!theme.header.band
      const framed = block.style.frame ? PAD : 0
      const inset = banded && !spans(block) ? BAND_PAD : 0
      const padX = Math.max(framed, inset)
      const padY = Math.max(framed, inset)
      const top = header && room && block.page === 0 && block.y <= PAGE.margin
      const beside =
        top && theme.photo.place === 'right' && block.col + block.span === 12 && block.span >= 8
      const below = top && theme.photo.place === 'sidebar' && block.col === 0
      const width = spanWidth(block.span) - 2 * padX - (beside ? room.width + BLOCK_GAP : 0)
      const { sectionId, entryId, style } = block
      const written = blockLines(project, sectionId, entryId, width, measure, style)
      const air = { height: padY, items: [] }
      let lines = padY && written.length ? [air, ...written, air] : written
      if (below && lines.length) lines = [{ height: room.height + BLOCK_GAP, items: [] }, ...lines]
      const spare = beside && lines.length ? room.height - total(lines) : 0
      if (spare > 0) lines = [...lines, { height: spare, items: [] }]
      const foot = banded && spans(block) ? BAND_FOOT + 1 : 0
      return { block, pad: padX, lines, gap: BLOCK_GAP + foot }
    })
    .filter(({ lines }) => lines.length > 0)

  const spots = resolve(
    contents.map(({ block, lines, gap }) => ({
      ...block,
      height: total(lines),
      rows: lines.map((line) => line.height),
      gap,
    })),
  )

  const byId = new Map(contents.map((c) => [c.block.id, c]))
  // sin páginas en blanco entre medias
  const used = [...new Set(spots.map((s) => s.page))].sort((a, b) => a - b)
  const pages: Placed[][] = used.map(() => [])
  const bands: Item[][] = used.map(() => [])

  for (const spot of spots) {
    const { block, lines, pad } = byId.get(spot.id)!
    const x = columnX(block.col)
    const page = used.indexOf(spot.page)
    const own = lines.slice(spot.from, spot.to)
    let offset = spot.y
    const items = own.flatMap((line) => {
      const moved = line.items.map((item) => move(item, x + pad, offset))
      offset += line.height
      return moved
    })
    const w = spanWidth(block.span)
    const h = total(own)
    if (block.id === 'header' && theme.header.band) {
      const color = block.style.accent ?? theme.header.band
      bands[page]!.push(
        spans(block)
          ? { kind: 'rect', x: 0, y: 0, w: PAGE.width, h: spot.y + h + BAND_FOOT, color }
          : { kind: 'rect', x, y: spot.y, w, h, color },
      )
    }
    if (block.style.frame) items.push(...outline(x, spot.y, w, h, block.style.accent ?? theme.ink))
    pages[page]!.push({
      id: block.id,
      sectionId: block.sectionId,
      entryId: block.entryId,
      page,
      col: block.col,
      span: block.span,
      x,
      y: spot.y,
      w,
      h,
      items,
    })
  }
  // orden de lectura: de arriba abajo y, a igual altura, de izquierda a derecha
  for (const blocks of pages) blocks.sort((a, b) => a.y - b.y || a.x - b.x)

  // las hojas que pide el contenido, más las añadidas, más las que pida una pieza suelta
  const pieces = placePieces(project, pages.flat())
  const total2 = Math.max(
    Math.max(1, pages.length) + project.layout.extraPages,
    ...pieces.map((p) => p.page + 1),
  )
  const all = Array.from({ length: total2 }, (_, i) => pages[i] ?? [])
  const page = Math.min(at.page, all.length - 1)
  const photo: PlacedPhoto | null = ratio
    ? {
        page,
        x: at.x,
        y: at.y,
        w: at.width,
        h: at.width * ratio,
        rotation: at.rotation,
        ...(theme.photo.frame ? { frame: true as const } : {}),
      }
    : null
  const kind = project.layout.background.kind
  const paper = kind === 'template' ? theme.page() : backgroundItems(project)
  const warnings: Warning[] = []
  if (photo && covers(photoAreas(photo), all[page]!, measure)) warnings.push('photo-covers-text')
  if (pieces.some((p) => !seeThrough(p) && covers([pieceArea(p)], all[p.page]!, measure)))
    warnings.push('decor-covers-text')
  if (faint(project, all, pieces)) warnings.push('low-contrast')
  return {
    pages: all,
    backgrounds: all.map((_, i) => [...paper, ...(bands[i] ?? [])]),
    photo,
    pieces,
    warnings,
  }
}
