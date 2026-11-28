import type { Project } from '../model/schema'
import { envelope } from './payload'
import { buildTex } from './tex'
import { FACES } from '../render/fonts'
import { layoutSheet } from '../render/layout'
import { measure, type FontName } from '../render/measure'
import { usedFonts } from '../render/used'

export function fileName(project: Project, end = '.pdf'): string {
  const name = project.header.name
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
  return `${name ? `CV - ${name}` : 'CV'}${end}`
}

async function font(name: FontName) {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${FACES[name].file}`)
  if (!response.ok) throw new Error(`falta la letra ${name}`)
  return [name, new Uint8Array(await response.arrayBuffer())] as const
}

function save(content: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // algunos navegadores aún están leyendo el archivo
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const downloadBackup = (project: Project) =>
  save(envelope(project), 'application/json', fileName(project, '.crivell.json'))

export type PdfOptions = {
  /** Lo que se guarda dentro para volver a abrirlo. */
  data: Project | null
  /** Lleva todo, también lo oculto: el nombre lo dice para no mandarlo sin querer. */
  editable: boolean
}

/** Genera el PDF en el navegador y lo guarda. La librería se carga solo al pedirlo. */
export async function downloadPdf(
  project: Project,
  { data, editable }: PdfOptions,
): Promise<{ missing: string[] }> {
  const { pages, pieces } = layoutSheet(project, measure)
  const used = usedFonts(pages, pieces)
  const [{ buildPdf }, ...files] = await Promise.all([import('./pdf'), ...used.map(font)])
  const { bytes, missing } = await buildPdf(project, Object.fromEntries(files), data)

  const name = fileName(project, editable ? ' (editable).pdf' : '.pdf')
  save(bytes as BlobPart, 'application/pdf', name)
  return { missing }
}

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Genera el Word en el navegador y lo guarda. */
export async function downloadDocx(project: Project, { data, editable }: PdfOptions) {
  const { buildDocx } = await import('./docx')
  const bytes = await buildDocx(project, data)
  save(bytes as BlobPart, DOCX, fileName(project, editable ? ' (editable).docx' : '.docx'))
}

/** El .tex solo, o en un .zip con la foto al lado. */
export async function texFile(project: Project, data: Project | null) {
  const { tex, photo } = await buildTex(project, data)
  if (!photo)
    return { bytes: new TextEncoder().encode(tex), type: 'application/x-tex', end: '.tex' }
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file('cv.tex', tex)
  zip.file('foto.jpg', photo)
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  return { bytes, type: 'application/zip', end: '.zip' }
}

export async function downloadTex(project: Project, { data, editable }: PdfOptions) {
  const { bytes, type, end } = await texFile(project, data)
  save(bytes as BlobPart, type, fileName(project, editable ? ` (editable)${end}` : end))
}
