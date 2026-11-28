// @vitest-environment node
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument } from 'pdf-lib'
import { pdfOptions } from '../../src/render/fonts'
import { measure, sanitize, type FontName } from '../../src/render/measure'
import { fontFiles } from './fonts'
import { pdfText } from './pdfText'

const SAMPLE = 'AV fi ffl Júlia Puigdellívol l·l ç ñ € –'
const FONTS: FontName[] = ['regular', 'bold', 'italic']

async function embedded(name: FontName) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  return { doc, font: await doc.embedFont(fontFiles()[name], pdfOptions(name)) }
}

it.each(FONTS)('mide igual que el PDF: %s', async (name) => {
  const { font } = await embedded(name)
  expect(measure(SAMPLE, name, 10)).toBeCloseTo((font.widthOfTextAtSize(SAMPLE, 10) * 25.4) / 72, 2)
})

it.each(FONTS)('el texto del PDF se puede copiar tal cual: %s', async (name) => {
  const { doc, font } = await embedded(name)
  doc.addPage().drawText(SAMPLE, { x: 40, y: 700, size: 10, font })
  expect(await pdfText(await doc.save())).toEqual([SAMPLE])
})

it('limpia lo que la fuente no puede escribir y dice qué ha quitado', () => {
  expect(sanitize('a\tb\nc 🙂 中', 'regular')).toEqual({ text: 'a b c  ', missing: ['🙂', '中'] })
})

it('junta los acentos pegados en dos piezas', () => {
  expect(sanitize('Júlia', 'regular')).toEqual({ text: 'Júlia', missing: [] })
})
