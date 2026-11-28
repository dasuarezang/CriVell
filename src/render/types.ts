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

/** Una fila de un bloque: `x` desde el borde izquierdo del bloque, `y` desde lo alto de la fila. */
export type Line = { height: number; items: Item[] }
