import fontkit from '@pdf-lib/fontkit'
import { degrees, PDFDocument, PDFString, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { Project } from '../model/schema'
import { PAGE } from '../render/grid'
import { layoutSheet, type PlacedPhoto } from '../render/layout'
import { pdfOptions } from '../render/fonts'
import { measure, type FontName } from '../render/measure'
import { usedFonts } from '../render/used'
import { missingChars } from '../render/missing'
import { ATTACHMENT, pack } from './payload'

const pt = (mm: number) => (mm * 72) / 25.4
const flip = (mm: number) => pt(PAGE.height - mm)

const color = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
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

/** pdf-lib gira desde la esquina de abajo y al revés que la pantalla, que gira desde el centro. */
async function drawPhoto(page: PDFPage, data: string, photo: PlacedPhoto) {
  const image = await page.doc.embedJpg(data)
  const width = pt(photo.w)
  const height = pt(photo.h)
  const angle = (-photo.rotation * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  page.drawImage(image, {
    x: pt(photo.x + photo.w / 2) - (width / 2) * cos + (height / 2) * sin,
    y: flip(photo.y + photo.h / 2) - (width / 2) * sin - (height / 2) * cos,
    width,
    height,
    rotate: degrees(-photo.rotation),
  })
}

export async function buildPdf(
  project: Project,
  /** Basta con las letras que use la hoja. */
  fonts: Partial<Record<FontName, Uint8Array>>,
  /** Lo que se guarda dentro para volver a abrirlo; sin nada, el PDF solo se puede leer. */
  data: Project | null = null,
): Promise<{ bytes: Uint8Array; pages: number; missing: string[] }> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)

  const creator = `CriVell v${__APP_VERSION__}`
  doc.setCreator(creator)
  doc.setProducer(creator)
  doc.setLanguage(project.cvLanguage)
  if (project.header.name.trim()) doc.setTitle(project.header.name.trim())

  if (data)
    await doc.attach(await pack(data), ATTACHMENT, {
      mimeType: 'application/gzip',
      description: 'CriVell',
    })

  const layout = layoutSheet(project, measure)
  const asset = project.assets[project.layout.photo.assetId ?? '']
  const faces = new Map<FontName, PDFFont>()
  for (const name of usedFonts(layout.pages)) {
    const file = fonts[name]
    if (!file) throw new Error(`falta la letra ${name}`)
    faces.set(name, await doc.embedFont(file, pdfOptions(name)))
  }
  for (const [number, blocks] of layout.pages.entries()) {
    const page = doc.addPage([pt(PAGE.width), pt(PAGE.height)])
    // se escribe en orden de lectura: es el orden en que se copia y se lee en voz alta
    for (const item of blocks.flatMap((b) => b.items)) {
      if (item.kind === 'text')
        page.drawText(item.text, {
          x: pt(item.x),
          y: flip(item.y),
          size: item.size,
          font: faces.get(item.font),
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
    if (asset && layout.photo?.page === number) await drawPhoto(page, asset.data, layout.photo)
  }

  return { bytes: await doc.save(), pages: layout.pages.length, missing: missingChars(project) }
}
