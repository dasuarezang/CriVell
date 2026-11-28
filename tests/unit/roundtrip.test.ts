// @vitest-environment node
import { gzipSync } from 'node:zlib'
import { PDFDocument } from 'pdf-lib'
import { moveBlock, movePhoto } from '../../src/editor/blocks'
import { ATTACHMENT, envelope } from '../../src/export/payload'
import { buildPdf } from '../../src/export/pdf'
import { readCv } from '../../src/import/read'
import { setPhoto, setSectionVisible } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import { measure } from '../../src/render/measure'
import { fontFiles as fonts } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

function full(): Project {
  let p = setPhoto(sampleProject(), { mime: 'image/jpeg', data: JPEG_30x40 })
  p = movePhoto(p, measure, { page: 0, x: 20, y: 200, width: 40, rotation: 12 })
  p = moveBlock(p, measure, 'skills', { page: 0, col: 0, y: 150, span: 6 })
  return setSectionVisible(p, 'languages', false)
}

const text = (value: string) => new TextEncoder().encode(value)

async function pdfWith(attachment: Uint8Array) {
  const doc = await PDFDocument.create()
  doc.addPage()
  await doc.attach(attachment, ATTACHMENT)
  return doc.save()
}

const reason = async (bytes: Uint8Array) => {
  const read = await readCv(bytes)
  return read.ok ? 'ok' : read.reason
}

it('del PDF vuelve exactamente el mismo CV', async () => {
  const project = full()
  const { bytes } = await buildPdf(project, fonts(), project)
  expect(await readCv(bytes)).toEqual({ ok: true, project })
})

it('se abre aunque otro programa haya vuelto a guardar el PDF', async () => {
  const project = full()
  const { bytes } = await buildPdf(project, fonts(), project)
  const again = await (await PDFDocument.load(bytes)).save({ useObjectStreams: false })
  expect(await readCv(again)).toEqual({ ok: true, project })
})

it('de la copia de seguridad vuelve exactamente el mismo CV', async () => {
  const project = full()
  expect(await readCv(text(envelope(project)))).toEqual({ ok: true, project })
})

it('un PDF de CriVell sin datos se distingue de un PDF cualquiera', async () => {
  const { bytes } = await buildPdf(full(), fonts())
  expect(await reason(bytes)).toBe('no-data')
  const doc = await PDFDocument.create()
  doc.addPage()
  expect(await reason(await doc.save())).toBe('unknown')
})

it('lo que no es nuestro se rechaza', async () => {
  expect(await reason(text('hola'))).toBe('unknown')
  expect(await reason(text('{"nombre":"otra cosa"}'))).toBe('unknown')
  expect(await reason(Uint8Array.from(Buffer.from(JPEG_30x40, 'base64')))).toBe('unknown')
  expect(await reason(new Uint8Array())).toBe('unknown')
})

it('lo roto se dice que está roto', async () => {
  expect(await reason(await pdfWith(gzipSync('{"app":"crivell"')))).toBe('damaged')
  expect(await reason(await pdfWith(gzipSync(envelope(full())).subarray(0, 40)))).toBe('damaged')
  expect(await reason(text('{"app":"crivell","project":{"schemaVersion":1}}'))).toBe('damaged')
  expect(await reason(text('%PDF-1.7 y nada más'))).toBe('damaged')
})

it('una versión más nueva se avisa', async () => {
  const newer = JSON.stringify({ app: 'crivell', project: { ...full(), schemaVersion: 99 } })
  expect(await reason(text(newer))).toBe('newer')
})

it('lo desmesurado no se abre', async () => {
  expect(await reason(new Uint8Array(31 * 1024 * 1024))).toBe('too-big')
  const bomb = gzipSync(Buffer.alloc(60 * 1024 * 1024, 32))
  expect(await reason(await pdfWith(bomb))).toBe('too-big')
  const wordy = full()
  wordy.header.name = 'a'.repeat(1_100_000)
  expect(await reason(text(envelope(wordy)))).toBe('too-big')
})

it('los valores absurdos se limpian al abrir', async () => {
  const p = full()
  p.layout.blocks[0] = { ...p.layout.blocks[0]!, page: 1e9, y: 1e9 }
  p.layout.photo.position = { page: 1e9, x: 1e9, y: -1e9, width: 1e9, rotation: 0 }
  const far = await readCv(text(envelope(p)))
  expect(far.ok && far.project.layout.blocks[0]!.page).toBeLessThanOrEqual(49)
  expect(far.ok && far.project.layout.blocks[0]!.y).toBeLessThanOrEqual(297)
  expect(far.ok && far.project.layout.photo.position).toBeNull()

  const fake = full()
  fake.assets[fake.layout.photo.assetId!] = { mime: 'image/svg+xml', data: 'PHN2Zy8+' }
  const clean = await readCv(text(envelope(fake)))
  expect(clean.ok && clean.project.assets).toEqual({})
  expect(clean.ok && clean.project.layout.photo).toEqual({
    assetId: null,
    visible: false,
    position: null,
  })
})
