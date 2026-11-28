import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, PDFString, rgb, type PDFPage } from 'pdf-lib'
import type { Project } from '../model/schema'
import { PAGE } from '../render/grid'
import { layoutSheet } from '../render/layout'
import { measure, PDF_FONT_OPTIONS, sanitize, type FontName } from '../render/measure'

const pt = (mm: number) => (mm * 72) / 25.4
const flip = (mm: number) => pt(PAGE.height - mm)

const color = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/** Signos escritos en lo que se imprime que la letra no puede dibujar. */
function missingChars(project: Project): string[] {
  const found = new Set<string>()
  const visit = (value: unknown, key = '') => {
    if (key === 'id' || key === 'kind' || key === 'logo') return
    if (typeof value === 'string')
      for (const char of sanitize(value, 'regular').missing) found.add(char)
    else if (typeof value === 'object' && value !== null)
      for (const [k, v] of Object.entries(value)) visit(v, k)
  }
  visit(project.header)
  visit(project.sections.filter((s) => s.visible))
  return [...found]
}

function addLink(page: PDFPage, rect: number[], url: string) {
  let address: string
  try {
    // los paréntesis romperían la cadena del PDF
    address = new URL(url).href.replace(/\(/g, '%28').replace(/\)/g, '%29')
  } catch {
    return
  }
  const { context } = page.doc
  page.node.addAnnot(
    context.register(
      context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: rect,
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(address) },
      }),
    ),
  )
}

export async function buildPdf(
  project: Project,
  fonts: Record<FontName, Uint8Array>,
): Promise<{ bytes: Uint8Array; pages: number; missing: string[] }> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const embed = (name: FontName) => doc.embedFont(fonts[name], PDF_FONT_OPTIONS)
  const faces = {
    regular: await embed('regular'),
    bold: await embed('bold'),
    italic: await embed('italic'),
  }

  const creator = `CriVell v${__APP_VERSION__}`
  doc.setCreator(creator)
  doc.setProducer(creator)
  doc.setLanguage(project.cvLanguage)
  if (project.header.name.trim()) doc.setTitle(project.header.name.trim())

  const layout = layoutSheet(project, measure)
  for (const blocks of layout.pages) {
    const page = doc.addPage([pt(PAGE.width), pt(PAGE.height)])
    // se escribe en orden de lectura: es el orden en que se copia y se lee en voz alta
    for (const item of blocks.flatMap((b) => b.items)) {
      if (item.kind === 'text')
        page.drawText(item.text, {
          x: pt(item.x),
          y: flip(item.y),
          size: item.size,
          font: faces[item.font],
          color: color(item.color),
        })
      else if (item.kind === 'line')
        page.drawLine({
          start: { x: pt(item.x1), y: flip(item.y1) },
          end: { x: pt(item.x2), y: flip(item.y2) },
          thickness: pt(0.2),
          color: color(item.color),
        })
      else
        addLink(
          page,
          [pt(item.x), flip(item.y + item.h), pt(item.x + item.w), flip(item.y)],
          item.url,
        )
    }
  }

  return { bytes: await doc.save(), pages: layout.pages.length, missing: missingChars(project) }
}
