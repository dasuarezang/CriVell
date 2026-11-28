// @vitest-environment node
import { gzipSync } from 'node:zlib'
import JSZip from 'jszip'
import { PDFDocument } from 'pdf-lib'
import { moveBlock, movePhoto } from '../../src/editor/blocks'
import { envelope } from '../../src/export/payload'
import { buildTex, escapeTex, TEX_ATTACHMENT } from '../../src/export/tex'
import { readCv } from '../../src/import/read'
import { setPhoto, setSectionVisible } from '../../src/model/operations'
import { measure } from '../../src/render/measure'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const missing = () => new Set<string>()

it('escapa todo lo que LaTeX entiende como orden', () => {
  expect(escapeTex('& % $ # _ { }', missing())).toBe('\\& \\% \\$ \\# \\_ \\{ \\}')
  expect(escapeTex('a~b^c\\d', missing())).toBe(
    'a\\textasciitilde{}b\\textasciicircum{}c\\textbackslash{}d',
  )
  expect(escapeTex('<x> [y] "z" a--b', missing())).toBe(
    '\\textless{}x\\textgreater{} {[}y{]} \\textquotedbl{}z\\textquotedbl{} a-{}-b',
  )
  expect(escapeTex('uno\n\ndos\u0001', missing())).toBe('uno dos')
})

it('lo que pdflatex no sabe escribir se quita y se avisa', () => {
  const lost = missing()
  expect(escapeTex('Júlia Puigŀat 5 Ω → 日🙂', lost)).toBe(
    'Júlia Puigl\\textperiodcentered{}at 5 $\\Omega$ $\\rightarrow$ ',
  )
  expect([...lost]).toEqual(['日', '🙂'])
})

it('nada de lo escrito puede cerrar el documento ni ejecutar órdenes', async () => {
  const project = sampleProject()
  project.header.name = '\\end{document}\\input{/etc/passwd}'
  project.header.links = [{ id: 'k', label: 'x', url: 'ejemplo.com/a b\\}{%#^^41' }]
  const { tex } = await buildTex(project, null)
  expect(tex.match(/\\end\{document\}/g)).toHaveLength(1)
  expect(tex).not.toContain('\\input{')
  expect(tex).toContain('\\href{https://ejemplo.com/a\\%20b\\%5C\\%7D\\%7B\\%\\#\\%5E\\%5E41}')
})

it('lleva el texto de la hoja, en su orden y sin lo oculto', async () => {
  const project = setSectionVisible(sampleProject(), 'languages', false)
  const { tex } = await buildTex(project, null)
  const order = ['Júlia Soler', 'Perfil', 'Redes Ficticias', 'Grado en Telecomunicación']
  const at = order.map((value) => tex.indexOf(value))
  expect(at).not.toContain(-1)
  expect(at).toEqual([...at].sort((a, b) => a - b))
  expect(tex).toContain('\\item Cableé armarios')
  expect(tex).not.toContain('Inglés')
  expect(tex).not.toContain('crivell-data')

  const moved = moveBlock(project, measure, 'summary', { page: 0, col: 0, y: 280 })
  const after = (await buildTex(moved, null)).tex
  expect(after.indexOf('Perfil')).toBeGreaterThan(after.indexOf('Redes Ficticias'))
})

it('con datos se vuelve a abrir, desde el .tex y desde el zip', async () => {
  const project = setPhoto(sampleProject(), { mime: 'image/jpeg', data: JPEG_30x40 })
  const { tex, photo } = await buildTex(project, project)
  expect(tex).toContain('\\embedfile{' + TEX_ATTACHMENT + '}')
  expect(photo!.length).toBeGreaterThan(100)
  const bytes = new TextEncoder().encode(tex.replace(/\n/g, '\r\n'))
  expect(await readCv(bytes)).toEqual({ ok: true, project })

  const zip = new JSZip()
  zip.file('cv.tex', tex)
  zip.file('foto.jpg', photo!)
  const packed = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  expect(await readCv(packed)).toEqual({ ok: true, project })
})

it('un .tex sin datos lo dice, y uno ajeno se rechaza', async () => {
  const bytes = new TextEncoder().encode((await buildTex(sampleProject(), null)).tex)
  expect(await readCv(bytes)).toEqual({ ok: false, reason: 'no-data' })
  const other = new TextEncoder().encode('\\documentclass{article}\\begin{document}\\end{document}')
  expect(await readCv(other)).toEqual({ ok: false, reason: 'unknown' })
})

it('la foto movida queda donde está; en su sitio, el nombre le deja hueco', async () => {
  const home = setPhoto(sampleProject(), { mime: 'image/jpeg', data: JPEG_30x40 })
  expect((await buildTex(home, null)).tex).toContain('\\begin{minipage}')
  const moved = movePhoto(home, measure, { page: 0, x: 20, y: 200, width: 40, rotation: 12 })
  const { tex } = await buildTex(moved, null)
  expect(tex).not.toContain('\\begin{minipage}')
  expect(tex).toContain('\\rotatebox[origin=c]{-12}')
  expect(tex).toContain('\\LenToUnit{20mm}')
})

it('el PDF compilado desde el .tex se puede volver a abrir', async () => {
  const project = sampleProject()
  const doc = await PDFDocument.create()
  doc.addPage()
  // lo mismo que mete embedfile: el texto en base64
  const base64 = gzipSync(envelope(project)).toString('base64')
  await doc.attach(new TextEncoder().encode(`${base64}\n`), TEX_ATTACHMENT)
  expect(await readCv(await doc.save())).toEqual({ ok: true, project })
})

it('una palabra larguísima puede partirse en vez de salirse de la hoja', () => {
  const out = escapeTex('a'.repeat(90) + ' corta', missing())
  expect(out.split('\\allowbreak{}').length).toBeGreaterThan(3)
  expect(out.replaceAll('\\allowbreak{}', '')).toBe('a'.repeat(90) + ' corta')
  expect(escapeTex('electroencefalograma', missing())).toBe('electroencefalograma')
})

it('lo que se queda vacío no deja viñetas ni dos puntos sueltos', async () => {
  const project = sampleProject()
  for (const s of project.sections) {
    if (s.kind === 'projects') s.entries[0]!.bullets = ['日本']
    if (s.kind === 'skills') s.entries = [{ id: 's', name: '日', items: ['C'] }]
  }
  const { tex } = await buildTex(project, null)
  expect(tex).not.toMatch(/\\item *\n/)
  expect(tex).not.toMatch(/\\begin\{itemize\}\n\\end\{itemize\}/)
  expect(tex).not.toContain('\\textbf{:}')
  expect(tex).not.toContain('\\vspace{-1mm}')
})
