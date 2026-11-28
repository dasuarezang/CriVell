// @vitest-environment node
import { PDFDocument } from 'pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { fileName } from '../../src/export/download'
import { buildPdf } from '../../src/export/pdf'
import { createProject } from '../../src/model/create'
import type { Block, Project } from '../../src/model/schema'
import { fontFiles } from './fonts'
import { pdfText } from './pdfText'
import { sampleProject } from './sample'

const build = (project: Project) => buildPdf(project, fontFiles())
const text = async (project: Project) => (await pdfText((await build(project)).bytes)).join('\n')

function inOrder(haystack: string, needles: string[]) {
  const found = needles.map((n) => haystack.indexOf(n))
  expect(found.every((i) => i >= 0)).toBe(true)
  expect(found).toEqual([...found].sort((a, b) => a - b))
}

async function open<T>(bytes: Uint8Array, read: (doc: Awaited<Doc>) => Promise<T>) {
  const task = getDocument({ data: bytes.slice() })
  const result = await read(await task.promise)
  await task.destroy()
  return result
}
type Doc = ReturnType<typeof getDocument>['promise']

const block = (id: string, col: number, span: number, y: number): Block => ({
  id,
  sectionId: id,
  entryId: null,
  page: 0,
  col,
  span,
  y,
  style: { frame: false, titleAlign: 'left', accent: null },
})

it('el texto sale entero y en el orden en que se lee', async () => {
  inOrder(await text(sampleProject()), [
    'Júlia Soler',
    'julia@ejemplo.com',
    'Perfil',
    'Busco prácticas de redes',
    'Experiencia',
    'Redes Ficticias',
    'Educación',
    'Universidad Inventada',
  ])
})

it('con dos columnas: de arriba abajo y, a igual altura, de izquierda a derecha', async () => {
  const p = sampleProject()
  for (const s of p.sections) s.visible = ['skills', 'languages', 'awards'].includes(s.id)
  p.layout.blocks = [
    block('awards', 0, 12, 200),
    block('languages', 6, 6, 100),
    block('skills', 0, 6, 100),
    block('header', 0, 12, 15),
  ]
  inOrder(await text(p), ['Júlia Soler', 'Habilidades', 'Idiomas', 'Premios'])
})

it('dice quién lo ha creado y no lleva adjuntos', async () => {
  const { bytes } = await build(sampleProject())
  const doc = await PDFDocument.load(bytes, { updateMetadata: false })
  expect(doc.getCreator()).toBe('CriVell v0.2')
  expect(doc.getTitle()).toBe('Júlia Soler')
  expect(await open(bytes, (d) => d.getAttachments())).toBeNull()
})

it('los enlaces se pueden pulsar', async () => {
  const p = sampleProject()
  p.header.links.push({ id: 'k2', label: '', url: 'https://ejemplo.com/a(b)' })
  const { bytes } = await build(p)
  const urls = await open(bytes, async (d) =>
    (await (await d.getPage(1)).getAnnotations()).map((a: { url?: string }) => a.url),
  )
  expect(urls).toContain('https://ejemplo.com/julia')
  expect(urls).toContain('https://ejemplo.com/a%28b%29')
})

it('con signos que la letra no tiene no falla y dice cuáles son', async () => {
  const p = sampleProject()
  p.header.name = 'Júlia 🙂'
  const summary = p.sections.find((s) => s.kind === 'summary')!
  if (summary.kind === 'summary') summary.text = '中 hola\tmundo 🙂'
  const { missing, bytes } = await build(p)
  expect(missing).toEqual(['🙂', '中'])
  expect((await pdfText(bytes)).join()).toContain('hola mundo')
})

it('no avisa por lo que no se imprime', async () => {
  const p = sampleProject()
  const awards = p.sections.find((s) => s.id === 'awards')!
  awards.visible = false
  awards.title = '中'
  expect((await build(p)).missing).toEqual([])
})

it('tiene las mismas páginas que la pantalla, y un CV vacío es una en blanco', async () => {
  expect((await build(createProject('es'))).pages).toBe(1)
  const p = sampleProject()
  p.layout.blocks = [{ ...block('skills', 0, 12, 20), page: 1 }]
  const { bytes, pages } = await build(p)
  expect(pages).toBe(2)
  expect(await pdfText(bytes)).toHaveLength(2)
})

it('pone el nombre al archivo sin signos prohibidos', () => {
  const named = (name: string) =>
    fileName({ ...createProject(), header: { ...createProject().header, name } })
  expect(named('Júlia Soler')).toBe('CV - Júlia Soler.pdf')
  expect(named(' a/b\\c:d*e?f"g<h>i|j. ')).toBe('CV - abcdefghij.pdf')
  expect(named('')).toBe('CV.pdf')
  expect(named('x'.repeat(300)).length).toBeLessThanOrEqual(90)
})
