// @vitest-environment node
import { gzipSync } from 'node:zlib'
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib'
import { detachEntry } from '../../src/editor/blocks'
import { ATTACHMENT, envelope } from '../../src/export/payload'
import { buildPdf } from '../../src/export/pdf'
import { onlyVisible } from '../../src/export/visible'
import { readCv } from '../../src/import/read'
import { readFile } from '../../src/import/readFile'
import { setPhoto } from '../../src/model/operations'
import type { Project, Section } from '../../src/model/schema'
import { measure } from '../../src/render/measure'
import { fontFiles } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const text = (value: string) => new TextEncoder().encode(value)

const reason = async (bytes: Uint8Array) => {
  const read = await readCv(bytes)
  return read.ok ? 'ok' : read.reason
}

const find = <K extends Section['kind']>(p: Project, kind: K) =>
  p.sections.find((s) => s.kind === kind) as Extract<Section, { kind: K }>

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

type Fake = {
  terminated: boolean
  onmessage?: (e: { data: unknown }) => void
  onerror?: () => void
}

function fakeWorker(behave: (worker: Fake) => void) {
  const made: Fake[] = []
  vi.stubGlobal(
    'Worker',
    class {
      terminated = false
      onmessage?: Fake['onmessage']
      onerror?: Fake['onerror']
      constructor() {
        made.push(this)
      }
      postMessage() {
        queueMicrotask(() => behave(this))
      }
      terminate() {
        this.terminated = true
      }
    },
  )
  return made
}

it('un archivo que no se termina de leer se corta y la pestaña sigue libre', async () => {
  vi.useFakeTimers()
  const made = fakeWorker(() => {})
  const read = readFile(text('x'))
  await vi.advanceTimersByTimeAsync(20_000)
  expect(await read).toEqual({ ok: false, reason: 'too-big' })
  expect(made[0]!.terminated).toBe(true)
})

it('lo que lee aparte llega tal cual, y si se rompe se dice que está dañado', async () => {
  fakeWorker((w) => w.onmessage!({ data: { ok: false, reason: 'unknown' } }))
  expect(await readFile(text('x'))).toEqual({ ok: false, reason: 'unknown' })
  const made = fakeWorker((w) => w.onerror!())
  expect(await readFile(text('x'))).toEqual({ ok: false, reason: 'damaged' })
  expect(made[0]!.terminated).toBe(true)
})

it('un índice que se apunta a sí mismo miles de veces se deja enseguida', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  const node = doc.context.obj({}) as PDFDict
  const ref = doc.context.register(node)
  const kids = PDFArray.withContext(doc.context)
  for (let i = 0; i < 400_000; i += 1) kids.push(ref)
  node.set(PDFName.of('Kids'), kids)
  doc.catalog.set(PDFName.of('Names'), doc.context.obj({ EmbeddedFiles: ref }))
  const bytes = await doc.save()
  const start = performance.now()
  expect(await reason(bytes)).toBe('unknown')
  expect(performance.now() - start).toBeLessThan(2000)
}, 60_000)

it('se abre también si otro programa escribe el filtro como lista', async () => {
  const project = sampleProject()
  const { bytes } = await buildPdf(project, fontFiles(), project)
  const doc = await PDFDocument.load(bytes)
  let changed = 0
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue
    if (object.dict.get(PDFName.of('Type')) !== PDFName.of('EmbeddedFile')) continue
    object.dict.set(PDFName.of('Filter'), doc.context.obj([PDFName.of('FlateDecode')]))
    changed += 1
  }
  expect(changed).toBe(1)
  expect(await readCv(await doc.save())).toEqual({ ok: true, project })
})

it.each([
  [
    'miles de entradas',
    (p: Project) => {
      const s = find(p, 'skills')
      s.entries = Array.from({ length: 3000 }, (_, i) => ({ id: `k${i}`, name: 'a', items: [] }))
    },
  ],
  [
    'miles de líneas en una entrada',
    (p: Project) => {
      find(p, 'experience').entries[0]!.roles[0]!.bullets = Array.from({ length: 2000 }, () => 'a')
    },
  ],
  [
    'cientos de apartados',
    (p: Project) => {
      for (let i = 0; i < 200; i += 1)
        p.sections.push({ id: `c${i}`, kind: 'custom', visible: true, title: 'a', entries: [] })
    },
  ],
])('un CV imposible (%s) no se abre', async (_, ruin) => {
  const p = sampleProject()
  ruin(p)
  expect(await reason(text(envelope(p)))).toBe('too-big')
})

it('una foto que CriVell no pudo hacer no se abre con el CV', async () => {
  const bytes = atob(JPEG_30x40)
  const at = bytes.indexOf('\xff\xc0') + 5
  const huge = btoa(bytes.slice(0, at) + '\xff\xff\xff\xff' + bytes.slice(at + 4))
  const p = setPhoto(sampleProject(), { mime: 'image/jpeg', data: huge })
  const read = await readCv(text(envelope(p)))
  expect(read.ok && read.project.assets).toEqual({})
})

it('un adjunto sin comprimir como esperamos sigue dando aviso', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  await doc.attach(gzipSync('{"app":"crivell"'), ATTACHMENT)
  expect(await reason(await doc.save())).toBe('damaged')
})

it('un título que no se imprime no viaja a la empresa', () => {
  // el perfil sin texto
  const empty = sampleProject()
  Object.assign(find(empty, 'summary'), { title: 'SECRETOperfil', text: '  ' })
  expect(envelope(onlyVisible(empty))).not.toContain('SECRETO')

  // entradas que no pintan nada
  const blank = sampleProject()
  const awards = find(blank, 'awards')
  Object.assign(awards, { visible: true, title: 'SECRETOpremios' })
  awards.entries = [{ id: 'a1', title: '', issuer: '', date: '', description: '' }]
  expect(envelope(onlyVisible(blank))).not.toContain('SECRETO')

  // todas sacadas aparte y la que quedaba dentro, borrada
  let apart = sampleProject()
  const projects = find(apart, 'projects')
  projects.title = 'SECRETOproyectos'
  projects.entries.push({ ...projects.entries[0]!, id: 'p2' })
  apart = detachEntry(apart, measure, 'projects', 'p1')
  find(apart, 'projects').entries = find(apart, 'projects').entries.filter((e) => e.id === 'p1')
  expect(envelope(onlyVisible(apart))).not.toContain('SECRETO')
})
