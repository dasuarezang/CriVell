import type { FontName } from './measure'

type Face = {
  /** Archivo en public/fonts: el mismo para la pantalla y para el PDF. */
  file: string
  family: string
  bold?: true
  italic?: true
}

const LATIN = 'CriVell CV'
const SANS = 'CriVell Sans'
const CLEAR = 'CriVell Clear'
const TYPE = 'CriVell Type'

export const FACES: Record<FontName, Face> = {
  // Latin Modern: la hoja clásica
  regular: { file: 'lmroman10-regular.otf', family: LATIN },
  bold: { file: 'lmroman10-bold.otf', family: LATIN, bold: true },
  italic: { file: 'lmroman10-italic.otf', family: LATIN, italic: true },
  // Carlito mide igual que Calibri: así el Word se parece al PDF
  sans: { file: 'carlito-regular.ttf', family: SANS },
  sansBold: { file: 'carlito-bold.ttf', family: SANS, bold: true },
  sansItalic: { file: 'carlito-italic.ttf', family: SANS, italic: true },
  clear: { file: 'atkinson-regular.ttf', family: CLEAR },
  clearBold: { file: 'atkinson-bold.ttf', family: CLEAR, bold: true },
  clearItalic: { file: 'atkinson-italic.ttf', family: CLEAR, italic: true },
  hand: { file: 'caveat-bold.ttf', family: 'CriVell Hand', bold: true },
  // Courier Prime: la máquina de escribir
  type: { file: 'courier-regular.ttf', family: TYPE },
  typeBold: { file: 'courier-bold.ttf', family: TYPE, bold: true },
  typeItalic: { file: 'courier-italic.ttf', family: TYPE, italic: true },
}

/**
 * Sin ligaduras, alternativas ni kerning: el texto se copia tal cual y mide igual que en pantalla.
 * Latin Modern va entera: al recortarla, pdf-lib la deja ilegible. Las demás se recortan.
 */
export const pdfOptions = (name: FontName) => ({
  subset: FACES[name].file.endsWith('.ttf'),
  features: { liga: false, clig: false, calt: false, kern: false },
})
