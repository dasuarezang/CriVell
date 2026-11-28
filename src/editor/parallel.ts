import type { Placed } from '../render/layout'

/** Hay bloques uno al lado de otro, que los filtros de empresa pueden leer mal. */
export const inParallel = (pages: Placed[][]) =>
  pages.some((blocks) =>
    blocks.some((a) =>
      blocks.some((b) => a.col + a.span <= b.col && a.y < b.y + b.h && b.y < a.y + a.h),
    ),
  )
