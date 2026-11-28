import type { Project } from '../model/schema'
import { PAGE } from './grid'
import { jpegSize } from './photo'
import type { Item } from './types'

const full = (color: string): Item => ({
  kind: 'rect',
  x: 0,
  y: 0,
  w: PAGE.width,
  h: PAGE.height,
  color,
})

const across = (y: number, color: string): Item => ({
  kind: 'line',
  x1: 0,
  y1: y,
  x2: PAGE.width,
  y2: y,
  color,
})

const steps = (from: number, to: number, every: number) =>
  Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every)

/** El color sobre el que se lee en cada fondo liso; `null` si no se puede saber. */
export const PAPER: Record<string, string | null> = {
  plain: '#ffffff',
  grid: '#ffffff',
  lined: '#ffffff',
  dots: '#ffffff',
  kraft: '#c9a877',
  aged: '#f1e2bd',
  image: null,
}

/** Lo que se pinta bajo el contenido de cada hoja cuando se elige un fondo. */
export function backgroundItems(project: Project): Item[] {
  const { kind, assetId } = project.layout.background
  switch (kind) {
    case 'grid':
      return [
        ...steps(5, PAGE.width - 1, 5).map((x): Item => ({
          kind: 'line',
          x1: x,
          y1: 0,
          x2: x,
          y2: PAGE.height,
          color: '#d9e4f2',
        })),
        ...steps(5, PAGE.height - 1, 5).map((y) => across(y, '#d9e4f2')),
      ]
    case 'lined':
      return steps(24, PAGE.height - 4, 7).map((y) => across(y, '#bcd0ea'))
    case 'dots':
      return steps(7, PAGE.height - 5, 7).flatMap((y) =>
        steps(7, PAGE.width - 5, 7).map((x): Item => ({
          kind: 'circle',
          x,
          y,
          r: 0.35,
          color: '#b9b3a4',
        })),
      )
    case 'kraft':
      return [full('#c9a877')]
    case 'aged':
      return [
        full('#f1e2bd'),
        ...[
          [188, 286, 5],
          [196, 281, 2],
          [182, 290, 1.4],
          [12, 22, 2.5],
          [17, 17, 1.2],
          [201, 96, 1.6],
          [9, 203, 1],
        ].map(([x, y, r]): Item => ({ kind: 'circle', x: x!, y: y!, r: r!, color: '#e6d2a0' })),
      ]
    case 'image': {
      const asset = assetId ? project.assets[assetId] : undefined
      const size = asset && jpegSize(asset.data)
      if (!size || !assetId) return []
      // cubre la hoja entera sin deformarse; lo que sobra queda fuera
      const scale = Math.max(PAGE.width / size.width, PAGE.height / size.height)
      const [w, h] = [size.width * scale, size.height * scale]
      return [{ kind: 'image', x: (PAGE.width - w) / 2, y: (PAGE.height - h) / 2, w, h, assetId }]
    }
    default:
      return []
  }
}
