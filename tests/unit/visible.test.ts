// @vitest-environment node
import { PDFDocument } from 'pdf-lib'
import { moveBlock } from '../../src/editor/blocks'
import { envelope } from '../../src/export/payload'
import { buildPdf } from '../../src/export/pdf'
import { onlyVisible } from '../../src/export/visible'
import { readCv } from '../../src/import/read'
import { setPhoto, setPhotoVisible, setSectionVisible } from '../../src/model/operations'
import { projectSchema, type Project, type Section } from '../../src/model/schema'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { fontFiles } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { pdfText } from './pdfText'
import { sampleProject } from './sample'

function withSecrets(): Project {
  let p = setPhoto(sampleProject(), { mime: 'image/jpeg', data: JPEG_30x40 })
  p = setPhotoVisible(p, false)
  p = moveBlock(p, measure, 'languages', { page: 0, col: 0, y: 220, span: 6 })
  const find = <K extends Section['kind']>(kind: K) =>
    p.sections.find((s) => s.kind === kind) as Extract<Section, { kind: K }>

  // apartados ocultos: uno de serie, el perfil y uno propio
  find('languages').title = 'SECRETOtitulo'
  find('languages').entries[0]!.level = 'SECRETOnivel'
  p = setSectionVisible(p, 'languages', false)
  find('summary').text = 'SECRETOperfil'
  p = setSectionVisible(p, 'summary', false)
  p.sections.push({
    id: 'mine',
    kind: 'custom',
    visible: false,
    title: 'SECRETOpropio',
    entries: [{ id: 'c1', title: 'SECRETOentrada', body: '' }],
  })

  // sin nada dentro no se imprime, así que su título tampoco se ve
  p.sections.push({
    id: 'empty',
    kind: 'custom',
    visible: true,
    title: 'SECRETOvacio',
    entries: [],
  })

  // cosas que no se pintan dentro de apartados visibles
  const job = find('experience').entries[0]!
  job.logo = p.layout.photo.assetId
  job.roles[0]!.period = { start: '1977-03', end: '1978-04', text: 'Verano' }
  job.quote = { text: '  ', author: 'SECRETOautor', role: 'SECRETOcargo' }
  return projectSchema.parse(p)
}

const SECRET = /SECRETO|1977|1978/

it('de la versión para empresa no sale nada que no se vea', () => {
  const project = withSecrets()
  const seen = onlyVisible(project)
  expect(projectSchema.safeParse(seen).error).toBeUndefined()
  expect(envelope(seen)).not.toMatch(SECRET)
  expect(envelope(seen)).not.toContain(JPEG_30x40)
  expect(seen.sections.some((s) => s.id === 'mine')).toBe(false)
  // los apartados de serie siguen ahí, vacíos, para poder volver a usarlos
  expect(seen.sections.find((s) => s.id === 'languages')).toEqual({
    id: 'languages',
    kind: 'languages',
    visible: false,
    title: '',
    entries: [],
  })
  expect(seen.layout.blocks.some((b) => b.sectionId === 'languages')).toBe(false)
})

it('la hoja se ve igual que antes', () => {
  const project = withSecrets()
  expect(layoutSheet(onlyVisible(project), measure)).toEqual(layoutSheet(project, measure))
})

it('ni el PDF ni lo que lleva dentro dicen nada oculto', async () => {
  const project = withSecrets()
  for (const data of [onlyVisible(project), null]) {
    const { bytes } = await buildPdf(project, fontFiles(), data)
    expect((await pdfText(bytes.slice())).join(' ')).not.toMatch(SECRET)
    expect((await PDFDocument.load(bytes)).getTitle()).not.toMatch(SECRET)
    const read = await readCv(bytes)
    expect(read).toEqual(data ? { ok: true, project: data } : { ok: false, reason: 'no-data' })
  }
})

it('un CV sin nada oculto se queda como está', () => {
  const project = sampleProject()
  const seen = onlyVisible(project)
  expect(layoutSheet(seen, measure)).toEqual(layoutSheet(project, measure))
  expect(seen.header).toEqual(project.header)
})
