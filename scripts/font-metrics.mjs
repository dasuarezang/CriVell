// Anchos de cada carácter, para medir en la web sin cargar las fuentes ni fontkit.
import fontkit from '@pdf-lib/fontkit'
import { readFileSync, writeFileSync } from 'node:fs'

const metrics = Object.fromEntries(
  ['regular', 'bold', 'italic'].map((name) => {
    const font = fontkit.create(readFileSync(`public/fonts/lmroman10-${name}.otf`))
    const widths = font.characterSet
      .filter((code) => code >= 32 && font.hasGlyphForCodePoint(code))
      .sort((a, b) => a - b)
      .map((code) => [String.fromCodePoint(code), font.glyphForCodePoint(code).advanceWidth])
    return [name, { unitsPerEm: font.unitsPerEm, widths: Object.fromEntries(widths) }]
  }),
)

writeFileSync('src/render/metrics.json', `${JSON.stringify(metrics)}\n`)
