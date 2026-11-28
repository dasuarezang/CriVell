import type { Placed } from './layout'
import type { FontName } from './measure'

/** Las letras que de verdad aparecen: solo esas se piden y se meten en el PDF. */
export const usedFonts = (pages: Placed[][]): FontName[] => [
  ...new Set(
    pages.flat().flatMap((b) => b.items.flatMap((i) => (i.kind === 'text' ? [i.font] : []))),
  ),
]
