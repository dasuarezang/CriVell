import { safeFontkit } from './fontkit'
import { degrees, PDFDocument, PDFString, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { Project } from '../model/schema'
import { photoFrame } from '../render/photo'
import type { Item } from '../render/types'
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

type Box = { x: number; y: number; w: number; h: number }

/**
 * pdf-lib gira desde la esquina de abajo y al revés que la pantalla, que gira desde el centro de la
 * foto: aquí se calcula dónde queda esa esquina. `box` va desde ese centro.
 */
function turned(photo: PlacedPhoto, box: Box) {
  const angle = (photo.rotation * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const [x, y] = [box.x, box.y + box.h]
  return {
    x: pt(photo.x + photo.w / 2 + x * cos - y * sin),
    y: flip(photo.y + photo.h / 2 + x * sin + y * cos),
    width: pt(box.w),
    height: pt(box.h),
    rotate: degrees(-photo.rotation),
  }
}

async function drawPhoto(page: PDFPage, data: string, photo: PlacedPhoto) {
  const image = await page.doc.embedJpg(data)
  const frame = photo.frame ? photoFrame(photo.w, photo.h) : null
  for (const r of frame?.behind ?? [])
    page.drawRectangle({ ...turned(photo, r), color: color(r.color) })
  page.drawImage(image, turned(photo, { x: -photo.w / 2, y: -photo.h / 2, w: photo.w, h: photo.h }))
  for (const r of frame?.above ?? [])
    page.drawRectangle({ ...turned(photo, r), color: color(r.color) })
}

function draw(page: PDFPage, item: Item, faces: Map<FontName, PDFFont>) {
  switch (item.kind) {
    case 'text':
      return page.drawText(item.text, {
        x: pt(item.x),
        y: flip(item.y),
        size: item.size,
        font: faces.get(item.font),
        color: color(item.color),
      })
    case 'line':
      return page.drawLine({
        start: { x: pt(item.x1), y: flip(item.y1) },
        end: { x: pt(item.x2), y: flip(item.y2) },
        thickness: pt(0.2),
        color: color(item.color),
      })
    case 'rect':
      return page.drawRectangle({
        x: pt(item.x),
        y: flip(item.y + item.h),
        width: pt(item.w),
        height: pt(item.h),
        color: color(item.color),
      })
    case 'circle':
      return page.drawCircle({
        x: pt(item.x),
        y: flip(item.y),
        size: pt(item.r),
        color: color(item.color),
      })
    case 'link':
      return addLink(
        page,
        [pt(item.x), flip(item.y + item.h), pt(item.x + item.w), flip(item.y)],
        item.url,
      )
  }
}

export async function buildPdf(
  project: Project,
  /** Basta con las letras que use la hoja. */
  fonts: Partial<Record<FontName, Uint8Array>>,
  /** Lo que se guarda dentro para volver a abrirlo; sin nada, el PDF solo se puede leer. */
  data: Project | null = null,
): Promise<{ bytes: Uint8Array; pages: number; missing: string[] }> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(safeFontkit)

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
    for (const item of layout.backgrounds[number]!) draw(page, item, faces)
    // se escribe en orden de lectura: es el orden en que se copia y se lee en voz alta
    for (const item of blocks.flatMap((b) => b.items)) draw(page, item, faces)
    if (asset && layout.photo?.page === number) await drawPhoto(page, asset.data, layout.photo)
  }

  return { bytes: await doc.save(), pages: layout.pages.length, missing: missingChars(project) }
}
