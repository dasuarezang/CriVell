import metrics from './metrics.json' with { type: 'json' }

export type FontName =
  | 'regular'
  | 'bold'
  | 'italic'
  | 'sans'
  | 'sansBold'
  | 'sansItalic'
  | 'clear'
  | 'clearBold'
  | 'clearItalic'
  | 'hand'
  | 'type'
  | 'typeBold'
  | 'typeItalic'
/** Ancho en milímetros de un texto, a `size` puntos. */
export type Measure = (text: string, font: FontName, size: number) => number

export const PT_TO_MM = 25.4 / 72

type Table = { unitsPerEm: number; widths: Record<string, number> }
const tables: Record<FontName, Table> = metrics

const width = (table: Table, char: string) =>
  Object.hasOwn(table.widths, char) ? table.widths[char] : undefined

export const measure: Measure = (text, font, size) => {
  const table = tables[font]
  let units = 0
  for (const char of text) units += width(table, char) ?? 0
  return (units / table.unitsPerEm) * size * PT_TO_MM
}

export function sanitize(text: string, font: FontName): { text: string; missing: string[] } {
  const missing: string[] = []
  let clean = ''
  for (const char of text.normalize('NFC').replace(/[\t\n\r]/g, ' ')) {
    if (width(tables[font], char) === undefined) missing.push(char)
    else clean += char
  }
  return { text: clean, missing }
}
