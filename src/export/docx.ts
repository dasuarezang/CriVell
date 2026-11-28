import {
  AlignmentType,
  BorderStyle,
  convertMillimetersToTwip,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  TabStopType,
  TextRun,
  TextWrappingSide,
  TextWrappingType,
  VerticalPositionRelativeFrom,
  type IParagraphOptions,
} from 'docx'
import JSZip from 'jszip'
import type { Project } from '../model/schema'
import { layoutSheet, type PlacedPhoto } from '../render/layout'
import { measure } from '../render/measure'
import { themeOf } from '../render/themes'
import { encodeUrl, clean, outlineOf, type Part, type Row } from './outline'
import { packText } from './payload'

export const CV_NAMESPACE = 'urn:crivell:cv'

const MARGIN = 15
const WIDTH = 210 - 2 * MARGIN
const twip = convertMillimetersToTwip
const hex = (color: string) => color.slice(1).toUpperCase()
/** Word mide la letra en medios puntos. */
const half = (points: number) => Math.round(points * 2)

function photoRun(data: string, photo: PlacedPhoto) {
  const px = (mm: number) => Math.round((mm * 96) / 25.4)
  const emu = (mm: number) => Math.round(mm * 36000)
  return new ImageRun({
    type: 'jpg',
    data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    transformation: { width: px(photo.w), height: px(photo.h), rotation: photo.rotation },
    floating: {
      horizontalPosition: {
        relative: HorizontalPositionRelativeFrom.PAGE,
        offset: emu(photo.x),
      },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: emu(photo.y) },
      wrap: { type: TextWrappingType.SQUARE, side: TextWrappingSide.BOTH_SIDES },
    },
    altText: { name: 'foto', title: 'foto', description: 'foto' },
  })
}

function paragraphs(project: Project, part: Part): Paragraph[] {
  const theme = themeOf(project.template)
  const band = theme.header.band
  const header = part.sectionId === 'header'
  const accent = hex(part.accent ?? theme.accent)
  const shading =
    header && band
      ? { type: ShadingType.CLEAR, color: 'auto', fill: hex(part.accent ?? band) }
      : undefined
  const align = part.centred ? AlignmentType.CENTER : undefined
  const make = (options: IParagraphOptions) =>
    new Paragraph({ alignment: align, shading, ...options })
  const linked = (url: string | undefined, run: TextRun) =>
    url ? new ExternalHyperlink({ link: encodeUrl(url), children: [run] }) : run
  const soft = hex(theme.soft)

  const row = (r: Row): Paragraph => {
    switch (r.kind) {
      case 'name':
        return make({
          heading: HeadingLevel.TITLE,
          children: [new TextRun({ text: r.text, color: hex(theme.header.name) })],
        })
      case 'headline':
        return make({
          children: [
            new TextRun({
              text: r.text,
              color: hex(theme.header.headline),
              size: half(theme.size.headline),
            }),
          ],
        })
      case 'bullet':
        return make({ text: r.text, bullet: { level: 0 } })
      case 'gap':
        return make({ spacing: { after: 0 }, children: [new TextRun({ text: '', size: 8 })] })
      case 'dated':
        return make({
          keepNext: true,
          tabStops: [{ type: TabStopType.RIGHT, position: twip(WIDTH) }],
          children: [
            new TextRun({
              text: r.text,
              bold: r.font === 'bold',
              italics: r.font === 'italic',
            }),
            ...(r.date ? [new TextRun({ text: `\t${r.date}`, color: hex(theme.date) })] : []),
          ],
        })
      case 'labelled': {
        const column = twip(theme.labelColumn || 32)
        return make({
          tabStops: [{ type: TabStopType.LEFT, position: column }],
          indent: { left: column, hanging: column },
          children: [
            new TextRun({ text: r.label, bold: true }),
            new TextRun({ text: `\t${r.value}` }),
          ],
        })
      }
      case 'text':
        return make({
          indent: r.indent ? { left: twip(4) } : undefined,
          children: [
            linked(
              r.url,
              new TextRun({
                text: r.text,
                bold: r.font === 'bold',
                italics: r.font === 'italic',
                color: header ? hex(theme.header.contact) : r.soft ? soft : undefined,
              }),
            ),
          ],
        })
    }
  }

  const title = part.title
    ? [
        make({
          heading: HeadingLevel.HEADING_1,
          keepNext: true,
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D9E4F2' } },
          children: [new TextRun({ text: part.title, color: accent })],
        }),
      ]
    : []
  return [...title, ...part.rows.map(row)]
}

/** El CV dentro del Word, en una parte propia que Word conserva al volver a guardar. */
async function attach(docx: Uint8Array, data: Project): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(docx)
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const relations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const pack = 'http://schemas.openxmlformats.org/package/2006/relationships'
  const edit = async (name: string, find: string, add: string) => {
    const xml = await zip.file(name)!.async('string')
    zip.file(
      name,
      xml.replace(find, () => `${add}${find}`),
    )
  }
  zip.file('customXml/item1.xml', `${head}<cv xmlns="${CV_NAMESPACE}">${await packText(data)}</cv>`)
  zip.file(
    'customXml/itemProps1.xml',
    `${head}<ds:datastoreItem ds:itemID="{6F1C2B7A-52D4-4C1E-9B0E-3A9D1E5C7F20}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml"><ds:schemaRefs><ds:schemaRef ds:uri="${CV_NAMESPACE}"/></ds:schemaRefs></ds:datastoreItem>`,
  )
  zip.file(
    'customXml/_rels/item1.xml.rels',
    `${head}<Relationships xmlns="${pack}"><Relationship Id="rId1" Type="${relations}/customXmlProps" Target="itemProps1.xml"/></Relationships>`,
  )
  await edit(
    'word/_rels/document.xml.rels',
    '</Relationships>',
    `<Relationship Id="rIdCriVell" Type="${relations}/customXml" Target="../customXml/item1.xml"/>`,
  )
  await edit(
    '[Content_Types].xml',
    '</Types>',
    '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/>',
  )
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/** El Word de la hoja compacta: mismo contenido y orden; la maqueta es aproximada. */
export async function buildDocx(project: Project, data: Project | null): Promise<Uint8Array> {
  const theme = themeOf(project.template)
  const body = outlineOf(project).flatMap((part) => paragraphs(project, part))
  const { photo } = layoutSheet(project, measure)
  const asset = project.assets[project.layout.photo.assetId ?? '']
  // la foto cuelga del primer párrafo, así que sale en la primera hoja
  if (photo && asset)
    body.unshift(
      new Paragraph({ spacing: { after: 0, line: 20 }, children: [photoRun(asset.data, photo)] }),
    )

  const font = 'Calibri'
  const doc = new Document({
    creator: 'CriVell',
    title: clean(project.header.name) || 'CV',
    styles: {
      default: {
        document: {
          run: { font, size: half(theme.size.body), color: hex(theme.ink) },
          paragraph: { spacing: { after: 20 } },
        },
        title: { run: { font, size: half(theme.size.name), bold: true } },
        heading1: {
          run: { font, size: half(theme.size.title), bold: true },
          paragraph: { spacing: { before: 160, after: 60 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: twip(210), height: twip(297) },
            margin: {
              top: twip(MARGIN),
              bottom: twip(MARGIN),
              left: twip(MARGIN),
              right: twip(MARGIN),
            },
          },
        },
        children: body,
      },
    ],
  })
  const bytes = new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer())
  return data ? attach(bytes, data) : bytes
}
