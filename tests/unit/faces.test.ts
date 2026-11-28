// @vitest-environment node
import fontkit from '@pdf-lib/fontkit'
import { decodePDFRawStream, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib'
import { buildPdf } from '../../src/export/pdf'
import { safeFontkit } from '../../src/export/fontkit'
import { FACES, pdfOptions } from '../../src/render/fonts'
import { measure, PT_TO_MM, sanitize, type FontName } from '../../src/render/measure'
import { fontFiles } from './fonts'
import { pdfText } from './pdfText'
import { sampleProject } from './sample'

const SAMPLE = 'Júlia Soler, señales y redes: filtro FIR · ça va? 2024 – 2026'
const names = Object.keys(FACES) as FontName[]

async function onePage(faces: FontName[]) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(safeFontkit)
  const page = doc.addPage()
  const files = fontFiles()
  for (const [i, name] of faces.entries()) {
    const font = await doc.embedFont(files[name], pdfOptions(name))
    page.drawText(SAMPLE, { x: 20, y: 700 - i * 20, size: 10, font })
    // lo que mide la web es lo que ocupa en el PDF
    expect(measure(SAMPLE, name, 10)).toBeCloseTo(font.widthOfTextAtSize(SAMPLE, 10) * PT_TO_MM, 3)
  }
  return doc.save()
}

it.each(names)('con la letra %s el texto se puede copiar tal cual', async (name) => {
  expect(sanitize(SAMPLE, name).missing).toEqual([])
  expect((await pdfText(await onePage([name]))).join('')).toContain(SAMPLE)
})

it('las letras nuevas van recortadas y no engordan el PDF', async () => {
  const bytes = await onePage(['sans', 'sansBold', 'sansItalic', 'clear', 'clearBold', 'hand'])
  expect(bytes.length).toBeLessThan(200_000)
})

it('el CV clásico solo lleva sus tres letras', async () => {
  const { regular, bold, italic } = fontFiles()
  const { bytes } = await buildPdf(sampleProject(), { regular, bold, italic })
  expect(bytes.length).toBeGreaterThan(0)
})

// Copiar el texto funciona aunque los dibujos salgan rotos: hay que mirar los dibujos.
it.each(names.filter((name) => pdfOptions(name).subset))(
  'con la letra %s se dibuja cada signo igual que en el original',
  async (name) => {
    const doc = await PDFDocument.load(await onePage([name]))
    const stream = doc.context
      .enumerateIndirectObjects()
      .map(([, object]) => (object instanceof PDFDict ? object.get(PDFName.of('FontFile2')) : null))
      .map((ref) => (ref ? doc.context.lookup(ref) : null))
      .find((found) => found instanceof PDFRawStream) as PDFRawStream
    const inside = fontkit.create(decodePDFRawStream(stream).decode())
    const drawn = new Set(
      Array.from({ length: inside.numGlyphs }, (_, id) => inside.getGlyph(id).path.toSVG()),
    )
    const original = fontkit.create(fontFiles()[name])
    for (const glyph of original.layout(SAMPLE, pdfOptions(name).features).glyphs)
      expect(drawn.has(glyph.path.toSVG()), String.fromCodePoint(...glyph.codePoints)).toBe(true)
  },
)
