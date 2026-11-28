import fontkit from '@pdf-lib/fontkit'

type Bytes = {
  length: number
  copy: (target: Bytes) => void
  [index: number]: number
  constructor: new (length: number) => Bytes
}

/** La parte de fontkit que recorta una letra TrueType. */
type Subset = {
  glyf?: Bytes[]
  offset: number
  _addGlyph?: (this: Subset, glyph: number) => number
}

/** Dentro de una letra recortada, cada dibujo tiene que ocupar un número par de bytes. */
function even(subset: Subset) {
  const add = subset._addGlyph
  if (!add) return
  subset._addGlyph = function (glyph) {
    const index = add.call(this, glyph)
    const drawing = this.glyf![index]!
    if (drawing.length % 2) {
      const padded = new drawing.constructor(drawing.length + 1)
      drawing.copy(padded)
      padded[drawing.length] = 0
      this.glyf![index] = padded
      this.offset += 1
    }
    return index
  }
}

/**
 * fontkit anota dónde empieza cada dibujo dividido entre dos y no rellena los impares: al recortar
 * Carlito o Caveat salían letras en blanco, aunque el texto se copiaba bien.
 */
export const safeFontkit: typeof fontkit = {
  ...fontkit,
  create: (...args: Parameters<typeof fontkit.create>) => {
    const font = fontkit.create(...args)
    const make = font.createSubset?.bind(font)
    if (make)
      font.createSubset = () => {
        const subset = make()
        even(subset as unknown as Subset)
        return subset
      }
    return font
  },
}
