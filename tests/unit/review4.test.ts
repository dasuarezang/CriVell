// @vitest-environment node
/** Fallos que encontró la revisión final de la Fase 4. */
import JSZip from 'jszip'
import { moveBlock, movePhoto, setBlockStyle } from '../../src/editor/blocks'
import { buildDocx } from '../../src/export/docx'
import { envelope } from '../../src/export/payload'
import { buildTex } from '../../src/export/tex'
import { readCv } from '../../src/import/read'
import { setPhoto, setSectionVisible } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const withPhoto = (p: Project) => setPhoto(p, { mime: 'image/jpeg', data: JPEG_30x40 })

it('una copia de seguridad que menciona \\documentclass se vuelve a abrir', async () => {
  const project = sampleProject()
  project.header.headline = 'Escribo \\documentclass{article} a diario'
  const bytes = new TextEncoder().encode(envelope(project))
  expect(await readCv(bytes)).toEqual({ ok: true, project })
})

it('en Cuaderno, la cinta de la foto sobre un texto también se avisa', () => {
  // hoja casi vacía: debajo del texto hay sitio y la foto se queda donde se pone
  let project: Project = { ...sampleProject(), template: 'art' }
  for (const section of project.sections)
    if (section.kind !== 'summary') project = setSectionVisible(project, section.id, false)
  const put = (p: Project, x: number, y: number) =>
    movePhoto(p, measure, { page: 0, x, y, width: 30, rotation: 0 })
  // moverla una vez fija los bloques donde se ven; a partir de ahí los textos no se mueven
  const parked = put(withPhoto(project), 100, 200)
  const texts = layoutSheet(parked, measure)
    .pages[0]!.flatMap((b) => b.items)
    .filter((i) => i.kind === 'text')
  const last = texts.reduce((a, b) => (b.y > a.y ? b : a))
  // la foto empieza por debajo del último texto; la cinta, 4,5 mm más arriba, no
  expect(layoutSheet(put(parked, last.x, last.y + 2), measure).warnings).toEqual([
    'photo-covers-text',
  ])
  // control: más abajo, ni la cinta lo toca
  expect(layoutSheet(put(parked, last.x, last.y + 8), measure).warnings).toEqual([])
})

it('el estilo de un apartado oculto no se pierde al mover otro bloque', () => {
  let project = setBlockStyle(sampleProject(), measure, 'languages', {
    frame: true,
    accent: '#9a3324',
  })
  project = setSectionVisible(project, 'languages', false)
  project = moveBlock(project, measure, 'summary', { page: 0, col: 0, y: 200 })
  expect(project.layout.blocks.find((b) => b.id === 'languages')?.style).toMatchObject({
    frame: true,
    accent: '#9a3324',
  })
})

it('en el .tex, una cabecera más alta que la foto crece en vez de pisar lo siguiente', async () => {
  const { tex } = await buildTex(withPhoto(sampleProject()), null)
  // una caja de alto fijo imprime lo que sobra encima del primer apartado
  expect(tex).not.toMatch(/\\begin\{minipage\}\[t\]\[/)
  expect(tex).toMatch(/\\end\{minipage\}\\rule\[-[\d.]+mm\]\{0pt\}\{[\d.]+mm\}\\par/)
})

it('en el Word, los enlaces con espacios o llaves son direcciones válidas', async () => {
  const project: Project = { ...sampleProject(), template: 'word' }
  project.header.links = [{ id: 'k', label: 'Web', url: 'ejemplo.com/a b{z}|ñ?q=%20#x' }]
  const zip = await JSZip.loadAsync(await buildDocx(project, null))
  const rels = await zip.file('word/_rels/document.xml.rels')!.async('string')
  // lo que va tras # Word lo guarda aparte, como ancla del enlace
  expect(rels).toContain('Target="https://ejemplo.com/a%20b%7Bz%7D%7C%C3%B1?q=%20"')
  const xml = await zip.file('word/document.xml')!.async('string')
  expect(xml).toMatch(/<w:hyperlink [^>]*w:anchor="x"/)
})
