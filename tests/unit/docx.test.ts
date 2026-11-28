// @vitest-environment node
import { deflateRawSync, gzipSync } from 'node:zlib'
import JSZip from 'jszip'
import { moveBlock } from '../../src/editor/blocks'
import { buildDocx } from '../../src/export/docx'
import { onlyVisible } from '../../src/export/visible'
import { readCv } from '../../src/import/read'
import { setPhoto, setSectionVisible } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import { measure } from '../../src/render/measure'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const word = (): Project => ({ ...sampleProject(), template: 'word' })

async function open(bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes)
  const xml = await zip.file('word/document.xml')!.async('string')
  const parsed = [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1])
  return { zip, xml, text: parsed.join(' ') }
}

it('lleva el texto de la hoja, en su orden y sin lo oculto', async () => {
  const project = setSectionVisible(word(), 'languages', false)
  const { text } = await open(await buildDocx(project, null))
  const order = ['Júlia Soler', 'Perfil', 'Redes Ficticias', 'Grado en Telecomunicación']
  const at = order.map((value) => text.indexOf(value))
  expect(at).not.toContain(-1)
  expect(at).toEqual([...at].sort((a, b) => a - b))
  expect(text).toContain('Cableé armarios')
  expect(text).not.toContain('Inglés')

  const moved = moveBlock(project, measure, 'summary', { page: 0, col: 0, y: 280 })
  const after = (await open(await buildDocx(moved, null))).text
  expect(after.indexOf('Perfil')).toBeGreaterThan(after.indexOf('Redes Ficticias'))
})

it('los signos raros no rompen el archivo', async () => {
  const project = word()
  project.header.name = 'A & B <c> "d" \'e\'\u0001\u000b fin'
  const { text, xml } = await open(await buildDocx(project, null))
  expect(text).toContain('A &amp; B &lt;c&gt;')
  // eslint-disable-next-line no-control-regex
  expect(xml).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/)
})

it('la foto va dentro', async () => {
  const project = setPhoto(word(), { mime: 'image/jpeg', data: JPEG_30x40 })
  const { zip } = await open(await buildDocx(project, null))
  expect(Object.keys(zip.files).some((name) => /^word\/media\/.+\.jpe?g$/.test(name))).toBe(true)
})

it('con datos se vuelve a abrir igual; sin datos lo dice', async () => {
  const project = setPhoto(word(), { mime: 'image/jpeg', data: JPEG_30x40 })
  expect(await readCv(await buildDocx(project, project))).toEqual({ ok: true, project })
  expect(await readCv(await buildDocx(project, null))).toEqual({ ok: false, reason: 'no-data' })
  const company = await readCv(
    await buildDocx(project, onlyVisible(setSectionVisible(project, 'languages', false))),
  )
  expect(company.ok && JSON.stringify(company.project)).not.toContain('Inglés')
})

it('sigue abriéndose si otro programa vuelve a comprimirlo', async () => {
  const project = word()
  const zip = await JSZip.loadAsync(await buildDocx(project, project))
  const part = Object.keys(zip.files).find((n) => /^customXml\/item\d+\.xml$/.test(n))!
  zip.file('customXml/item7.xml', await zip.file(part)!.async('string'))
  zip.remove(part)
  const again = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  expect(await readCv(again)).toEqual({ ok: true, project })
})

it('rechaza un zip ajeno, roto o que se infla sin fin', async () => {
  const other = new JSZip()
  other.file('hola.txt', 'hola')
  const bytes = await other.generateAsync({ type: 'uint8array' })
  expect(await readCv(bytes)).toEqual({ ok: false, reason: 'unknown' })
  expect(await readCv(bytes.subarray(0, 20))).toEqual({ ok: false, reason: 'damaged' })

  const bomb = new JSZip()
  bomb.file(
    'customXml/item1.xml',
    `<cv xmlns="urn:crivell:cv">${gzipSync(Buffer.alloc(41 * 1024 * 1024)).toString('base64')}</cv>`,
  )
  const big = await bomb.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  expect(await readCv(big)).toEqual({ ok: false, reason: 'too-big' })
  expect(deflateRawSync('x').length).toBeGreaterThan(0)
})
