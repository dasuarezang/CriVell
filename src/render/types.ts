import type { FontName } from './measure'

/** Todo en milímetros; `y` de un texto es su línea base. */
export type Item =
  | {
      kind: 'text'
      x: number
      y: number
      text: string
      font: FontName
      size: number
      color: string
    }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string }
  | { kind: 'link'; x: number; y: number; w: number; h: number; url: string }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; color: string }
  | { kind: 'circle'; x: number; y: number; r: number; color: string }
  // trazado SVG: `d` y `width` van en unidades propias, que `scale` convierte a milímetros
  | {
      kind: 'path'
      x: number
      y: number
      scale: number
      d: string
      fill?: string
      stroke?: string
      width?: number
      opacity?: number
    }
  | { kind: 'image'; x: number; y: number; w: number; h: number; assetId: string }

/** Una fila de un bloque: `x` desde el borde izquierdo del bloque, `y` desde lo alto de la fila. */
export type Line = { height: number; items: Item[] }

/** Las cuatro rayas de un recuadro. */
export function outline(x: number, y: number, w: number, h: number, color: string): Item[] {
  const side = (x1: number, y1: number, x2: number, y2: number): Item => ({
    kind: 'line',
    x1,
    y1,
    x2,
    y2,
    color,
  })
  return [
    side(x, y, x + w, y),
    side(x + w, y, x + w, y + h),
    side(x + w, y + h, x, y + h),
    side(x, y + h, x, y),
  ]
}
