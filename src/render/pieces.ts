import type { Piece, Project } from '../model/schema'
import type { Placed } from './layout'
import { measure, PT_TO_MM, sanitize, type FontName } from './measure'
import { jpegSize, turnedSize } from './photo'
import { STICKERS, stickerItems } from './stickers'
import { themeOf } from './themes'
import type { Item } from './types'

/** Una pieza suelta ya colocada: sus elementos van medidos desde el centro. */
export type PlacedPiece = {
  id: string
  page: number
  cx: number
  cy: number
  w: number
  h: number
  rotation: number
  items: Item[]
  piece: Piece
}

const MARKER_OPACITY = 0.4

export const sectionOfBlock = (blockId: string) => blockId.split(':')[0]!

function shape(project: Project, piece: Piece): { w: number; h: number; items: Item[] } {
  if (piece.kind === 'sticker') {
    const sticker = STICKERS[piece.name] ?? STICKERS.star!
    return {
      w: piece.width,
      h: (piece.width * sticker.h) / sticker.w,
      items: stickerItems(piece.name, piece.width, piece.color, piece.text),
    }
  }
  if (piece.kind === 'image') {
    const asset = project.assets[piece.assetId]
    const size = asset && jpegSize(asset.data)
    const h = size ? (piece.width * size.height) / size.width : piece.width
    return {
      w: piece.width,
      h,
      items: [
        {
          kind: 'image',
          x: -piece.width / 2,
          y: -h / 2,
          w: piece.width,
          h,
          assetId: piece.assetId,
        },
      ],
    }
  }
  if (piece.kind === 'text') {
    const theme = themeOf(project.template)
    const font: FontName = piece.font === 'hand' ? 'hand' : theme.body
    const lines = piece.text.split('\n').map((line) => sanitize(line, font).text)
    const step = piece.size * PT_TO_MM * 1.2
    const w = Math.max(4, ...lines.map((line) => measure(line, font, piece.size)))
    const h = step * lines.length
    return {
      w,
      h,
      items: lines.map((text, i) => ({
        kind: 'text',
        x: -w / 2,
        y: -h / 2 + step * i + piece.size * PT_TO_MM * 0.9,
        text,
        font,
        size: piece.size,
        color: piece.color,
      })),
    }
  }
  const points: string[] = []
  const xs: number[] = []
  const ys: number[] = []
  for (let i = 0; i + 1 < piece.points.length; i += 2) {
    const [x, y] = [piece.points[i]!, piece.points[i + 1]!]
    xs.push(x)
    ys.push(y)
    points.push(`${i ? 'L' : 'M'}${x} ${y}`)
  }
  // un toque sin arrastrar deja un punto
  if (points.length === 1) points.push(`L${xs[0]! + 0.1} ${ys[0]}`)
  const wide = piece.width * piece.scale
  return {
    w: (Math.max(...xs) - Math.min(...xs)) * piece.scale + wide,
    h: (Math.max(...ys) - Math.min(...ys)) * piece.scale + wide,
    items: [
      {
        kind: 'path',
        x: 0,
        y: 0,
        scale: piece.scale,
        d: points.join(''),
        stroke: piece.color,
        width: piece.width,
        opacity: piece.tool === 'marker' ? MARKER_OPACITY : piece.tool === 'pencil' ? 0.75 : 1,
      },
    ],
  }
}

/**
 * Dónde queda cada pieza. La pegada a un apartado va con él (y se oculta con él); `pageOf` traduce
 * la hoja guardada a la hoja que de verdad se pinta.
 */
export function placePieces(project: Project, blocks: Placed[]): PlacedPiece[] {
  const hidden = new Set(project.sections.filter((s) => !s.visible).map((s) => s.id))
  return project.layout.decor.flatMap((piece) => {
    const { anchor } = piece
    if (anchor && hidden.has(sectionOfBlock(anchor.block))) return []
    const home = anchor ? blocks.find((b) => b.id === anchor.block) : undefined
    const at = home
      ? { page: home.page, cx: home.x + anchor!.dx, cy: home.y + anchor!.dy }
      : { page: piece.page, cx: piece.x, cy: piece.y }
    return [{ id: piece.id, ...at, rotation: piece.rotation, piece, ...shape(project, piece) }]
  })
}

/** Deja leer lo de debajo: rotulador, cinta, subrayados. */
export const seeThrough = ({ piece }: PlacedPiece) =>
  (piece.kind === 'stroke' && piece.tool === 'marker') ||
  (piece.kind === 'sticker' && !!STICKERS[piece.name]?.seeThrough)

/** El rectángulo recto que ocupa una pieza ya girada. */
export function pieceArea({ cx, cy, w, h, rotation }: PlacedPiece) {
  const turned = turnedSize(w, h, rotation)
  return {
    left: cx - turned.width / 2,
    right: cx + turned.width / 2,
    top: cy - turned.height / 2,
    bottom: cy + turned.height / 2,
  }
}
