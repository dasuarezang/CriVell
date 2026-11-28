import { measure, PT_TO_MM, sanitize } from './measure'
import type { Item } from './types'

/**
 * Pegatinas propias, dibujadas como trazados: salen igual en pantalla y en el PDF. Cada una se define
 * en una caja de `w` × `h` unidades centrada en el origen.
 */
export type Sticker = {
  w: number
  h: number
  /** Texto que se puede cambiar: dónde va y de qué tamaño. */
  text?: { y: number; size: number; color?: string }
  /** Deja leer lo de debajo: no cuenta como tapar. */
  seeThrough?: true
  draw: (color: string) => Shape[]
}

type Shape = { d: string; fill?: string; stroke?: string; width?: number; opacity?: number }

const line = (d: string, color: string, width = 3): Shape => ({ d, stroke: color, width })
const circle = (r: number, cx = 0, cy = 0) =>
  `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`

export const STICKERS: Record<string, Sticker> = {
  postit: {
    w: 68,
    h: 68,
    text: { y: 4, size: 14, color: '#2b2b2b' },
    draw: () => [
      { d: 'M-34 -34H34V14L14 34H-34Z', fill: '#ffe45c' },
      { d: 'M34 14H14V34Z', fill: '#e8c800' },
    ],
  },
  tape: {
    w: 60,
    h: 28,
    seeThrough: true,
    draw: () => [
      {
        d: 'M-30 -14H30L26 -9L30 -5L26 0L30 5L26 9L30 14H-30L-26 9L-30 5L-26 0L-30 -5L-26 -9Z',
        fill: '#f4a6b8',
        opacity: 0.55,
      },
      { ...line('M-16 -14L-24 14M-2 -14L-10 14M12 -14L4 14', '#ffffff'), opacity: 0.5 },
    ],
  },
  underline: {
    w: 84,
    h: 36,
    text: { y: 4, size: 24 },
    seeThrough: true,
    draw: () => [
      line('M-40 10Q-20 5 0 10T40 8', '#6b6b6b'),
      line('M-36 15Q0 11 38 15', '#9a9a9a', 1.5),
    ],
  },
  highlight: {
    w: 80,
    h: 30,
    text: { y: 7, size: 22 },
    seeThrough: true,
    draw: () => [{ d: 'M-38 -10Q0 -16 38 -12L36 12Q0 16 -36 12Z', fill: '#ffe45c', opacity: 0.55 }],
  },
  arrow: {
    w: 70,
    h: 36,
    draw: (color) => [line('M-32 14C-16 -16 12 -16 30 4M30 4L16 2M30 4L26 -10', color)],
  },
  stamp: {
    w: 68,
    h: 68,
    text: { y: 7, size: 18 },
    draw: (color) => [line(circle(31), color), line(circle(25), color, 1.2)],
  },
  star: {
    w: 56,
    h: 54,
    draw: (color) => [line('M0 -24L15.3 23L-24.7 -6H24.7L-15.3 23Z', color, 2.8)],
  },
  frame: {
    w: 76,
    h: 48,
    text: { y: 7, size: 20 },
    draw: (color) => [
      line('M-34 -19Q0 -24 34 -18Q38 2 34 22Q0 19 -34 22Q-38 2 -34 -19Z', color, 2.6),
    ],
  },
  squiggle: {
    w: 80,
    h: 24,
    draw: (color) => [line('M-36 2Q-27 -12 -18 2T0 2T18 2T36 2', color)],
  },
  heart: {
    w: 52,
    h: 46,
    draw: (color) => [
      line(
        'M0 18C-30 0 -24 -22 -10 -19C-3 -18 0 -10 0 -8C0 -10 3 -18 10 -19C24 -22 30 0 0 18Z',
        color,
      ),
    ],
  },
  antenna: {
    w: 60,
    h: 60,
    draw: (color) => [
      line('M0 -6L-14 28M0 -6L14 28M-8 14H8', color),
      line(
        'M-9 -15Q-15 -6 -9 3M9 -15Q15 -6 9 3M-18 -22Q-28 -6 -18 10M18 -22Q28 -6 18 10',
        color,
        2.5,
      ),
      { d: circle(3.5, 0, -6), fill: color },
    ],
  },
  wave: {
    w: 80,
    h: 36,
    draw: (color) => [line('M-36 0C-30 -20 -24 -20 -18 0S-6 20 0 0S12 -20 18 0S30 20 36 0', color)],
  },
}

export const STICKER_NAMES = Object.keys(STICKERS)

/** Las piezas de una pegatina de `width` milímetros, alrededor de su centro. */
export function stickerItems(name: string, width: number, color: string, text: string): Item[] {
  const sticker = Object.hasOwn(STICKERS, name) ? STICKERS[name]! : STICKERS.star!
  const scale = width / sticker.w
  const items: Item[] = sticker.draw(color).map((shape) => ({
    kind: 'path',
    x: 0,
    y: 0,
    scale,
    ...shape,
  }))
  const words = sanitize(text.trim(), 'hand').text
  if (sticker.text && words) {
    // la letra crece con la pegatina y encoge si el texto no cabe
    let size = (sticker.text.size * scale) / PT_TO_MM
    const room = width * 0.86
    const wide = measure(words, 'hand', size)
    if (wide > room) size *= room / wide
    items.push({
      kind: 'text',
      x: -measure(words, 'hand', size) / 2,
      y: sticker.text.y * scale,
      text: words,
      font: 'hand',
      size,
      color: sticker.text.color ?? color,
    })
  }
  return items
}
