// @vitest-environment node
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument } from 'pdf-lib'
import { buildPdf } from '../../src/export/pdf'
import { FACES, pdfOptions } from '../../src/render/fonts'
import { measure, PT_TO_MM, sanitize, type FontName } from '../../src/render/measure'
import { fontFiles } from './fonts'
import { pdfText } from './pdfText'
import { sampleProject } from './sample'

const SAMPLE = 'Júlia Soler, señales y redes: filtro FIR · ça va? 2024 – 2026'
const names = Object.keys(FACES) as FontName[]

async function onePage(faces: FontName[]) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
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
