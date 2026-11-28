import type { PDFDict, PDFDocument } from 'pdf-lib'
import { ATTACHMENT } from '../export/payload'
import { parseProject } from '../model/migrate'
import type { Project } from '../model/schema'
import { jpegSize } from '../render/photo'

export type Reason = 'unknown' | 'no-data' | 'damaged' | 'newer' | 'too-big'
export type Read = { ok: true; project: Project } | { ok: false; reason: Reason }

export const MAX_FILE = 30 * 1024 * 1024
const MAX_UNPACKED = 40 * 1024 * 1024
/** Sin contar las imágenes: un CV muy largo no llega ni a la décima parte. */
const MAX_TEXT = 1_000_000

const fail = (reason: Reason): Read => ({ ok: false, reason })

class TooBig extends Error {}

/** Descomprime parando en cuanto pasa del límite: un archivo pequeño puede inflarse sin fin. */
async function inflate(bytes: Uint8Array, format: CompressionFormat): Promise<Uint8Array> {
  const reader = new Response(bytes as BodyInit)
    .body!.pipeThrough(new DecompressionStream(format))
    .getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_UNPACKED) {
      await reader.cancel()
      throw new TooBig()
    }
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer())
}

/** El archivo que CriVell metió en el PDF, aunque otro programa lo haya reordenado. */
async function attachment(doc: PDFDocument): Promise<Uint8Array | null> {
  const { PDFArray, PDFDict, PDFHexString, PDFName, PDFRawStream, PDFString } =
    await import('pdf-lib')
  const key = (name: string) => PDFName.of(name)
  const root = doc.catalog
    .lookupMaybe(key('Names'), PDFDict)
    ?.lookupMaybe(key('EmbeddedFiles'), PDFDict)
  const pending: PDFDict[] = root ? [root] : []
  for (let visited = 0; pending.length && visited < 200; visited += 1) {
    const node = pending.pop()!
    const kids = node.lookupMaybe(key('Kids'), PDFArray)
    for (let i = 0; kids && i < kids.size(); i += 1) pending.push(kids.lookup(i, PDFDict))
    const names = node.lookupMaybe(key('Names'), PDFArray)
    for (let i = 0; names && i + 1 < names.size(); i += 2) {
      const name = names.lookup(i)
      if (!(name instanceof PDFString || name instanceof PDFHexString)) continue
      if (name.decodeText() !== ATTACHMENT) continue
      const stream = names
        .lookup(i + 1, PDFDict)
        .lookup(key('EF'), PDFDict)
        .lookup(key('F'))
      if (!(stream instanceof PDFRawStream)) throw new Error('adjunto ilegible')
      const filter = stream.dict.lookup(key('Filter'))
      if (!filter) return stream.getContents()
      if (filter !== key('FlateDecode')) throw new Error('adjunto ilegible')
      return inflate(stream.getContents(), 'deflate')
    }
  }
  return null
}

/** Quita lo que, aun siendo válido, no puede venir de CriVell y colgaría la hoja. */
function tidy(project: Project): Project {
  const assets = Object.fromEntries(
    Object.entries(project.assets).filter(
      ([, { mime, data }]) =>
        mime === 'image/jpeg' && /^[A-Za-z0-9+/]*={0,2}$/.test(data) && jpegSize(data) !== null,
    ),
  )
  const kept = (ref: string | null) => (ref !== null && Object.hasOwn(assets, ref) ? ref : null)
  const sections = project.sections.map((section) =>
    section.kind === 'summary'
      ? section
      : ({
          ...section,
          entries: section.entries.map((e) => ('logo' in e ? { ...e, logo: kept(e.logo) } : e)),
        } as typeof section),
  )
  const { blocks, photo } = project.layout
  const at = photo.position
  const lost =
    !!at && (at.page > 49 || Math.abs(at.x) > 400 || Math.abs(at.y) > 400 || at.width > 80)
  return {
    ...project,
    sections,
    assets,
    layout: {
      blocks: blocks.map((b) => ({ ...b, page: Math.min(b.page, 49), y: Math.min(b.y, 297) })),
      photo: kept(photo.assetId)
        ? { ...photo, position: lost ? null : at }
        : { assetId: null, visible: false, position: null },
    },
  }
}

function open(text: string, foreign: Reason): Read {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return fail(text.startsWith('{"app":"crivell"') ? 'damaged' : foreign)
  }
  if (typeof data !== 'object' || data === null || !('app' in data) || data.app !== 'crivell')
    return fail(foreign)
  const raw = 'project' in data ? data.project : null
  if (typeof raw === 'object' && raw !== null)
    if (JSON.stringify({ ...raw, assets: undefined }).length > MAX_TEXT) return fail('too-big')
  const parsed = parseProject(raw)
  if (parsed.ok) return { ok: true, project: tidy(parsed.project) }
  return fail(parsed.reason === 'newer' ? 'newer' : 'damaged')
}

const isPdf = (bytes: Uint8Array) =>
  new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-')

/** Lee un PDF de CriVell o una copia de seguridad. Todo pasa en el navegador. */
export async function readCv(bytes: Uint8Array): Promise<Read> {
  if (bytes.length > MAX_FILE) return fail('too-big')
  if (!isPdf(bytes)) return open(new TextDecoder().decode(bytes), 'unknown')
  try {
    const { PDFDocument } = await import('pdf-lib')
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const packed = await attachment(doc)
    if (!packed) return fail(doc.getCreator()?.startsWith('CriVell') ? 'no-data' : 'unknown')
    return open(new TextDecoder().decode(await inflate(packed, 'gzip')), 'damaged')
  } catch (error) {
    return fail(error instanceof TooBig ? 'too-big' : 'damaged')
  }
}
