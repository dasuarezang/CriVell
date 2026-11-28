// Anchos de cada carácter, para medir en la web sin cargar las fuentes ni fontkit.
import fontkit from '@pdf-lib/fontkit'
import { readFileSync, writeFileSync } from 'node:fs'
import { FACES } from '../src/render/fonts.ts'

const metrics = Object.fromEntries(
  Object.entries(FACES).map(([name, { file }]) => {
    const font = fontkit.create(readFileSync(`public/fonts/${file}`))
    const widths = font.characterSet
      .filter((code) => code >= 32 && font.hasGlyphForCodePoint(code))
      .sort((a, b) => a - b)
      // el ancho se lee de la tabla hmtx: pedirlo al dibujo falla en glifos vacíos de algunas TTF
      .map((code) => {
        const { metrics } = font.hmtx
        const id = Math.min(font.glyphForCodePoint(code).id, metrics.length - 1)
        return [String.fromCodePoint(code), metrics.get(id).advance]
      })
    return [name, { unitsPerEm: font.unitsPerEm, widths: Object.fromEntries(widths) }]
  }),
)

writeFileSync('src/render/metrics.json', `${JSON.stringify(metrics)}\n`)
