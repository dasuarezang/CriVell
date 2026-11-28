import type { Piece } from '../model/schema'

/** Cada pieza crece con algo distinto: el ancho, la letra o la escala del trazo. */
export function sizeOf(piece: Piece) {
  if (piece.kind === 'text') return { value: piece.size, min: 8, max: 72, step: 1 }
  if (piece.kind === 'stroke')
    return { value: Math.round(piece.scale * 100), min: 20, max: 400, step: 10 }
  return { value: piece.width, min: 8, max: 200, step: 2 }
}

export function resized(piece: Piece, value: number): Record<string, number> {
  const { min, max } = sizeOf(piece)
  const next = Math.min(max, Math.max(min, value))
  if (piece.kind === 'text') return { size: next }
  if (piece.kind === 'stroke') return { scale: next / 100 }
  return { width: next }
}
