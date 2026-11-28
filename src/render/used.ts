import type { Placed } from './layout'
import type { FontName } from './measure'
import type { Item } from './types'

/** Las letras que de verdad aparecen: solo esas se piden y se meten en el PDF. */
export const usedFonts = (pages: Placed[][], pieces: { items: Item[] }[] = []): FontName[] => [
  ...new Set(
    [...pages.flat(), ...pieces].flatMap((b) =>
      b.items.flatMap((i) => (i.kind === 'text' ? [i.font] : [])),
    ),
  ),
]
