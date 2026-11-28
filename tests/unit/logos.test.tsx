import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PDFDict, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib'
import { App } from '../../src/app/App'
import { buildPdf } from '../../src/export/pdf'
import { onlyVisible } from '../../src/export/visible'
import { setLang } from '../../src/i18n'
import { removeEntry, setEntryLogo, setSectionVisible } from '../../src/model/operations'
import { projectSchema, type Project } from '../../src/model/schema'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { createProjectStore } from '../../src/store/projectStore'
import { fontFiles } from './fonts'
import { JPEG_30x40 } from './jpeg'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

const logo = { mime: 'image/jpeg', data: JPEG_30x40 }
const entryOf = (p: Project) => {
  const section = p.sections.find((s) => s.id === 'experience')!
  if (section.kind !== 'experience') throw new Error()
  return section.entries[0]!
}
const withLogo = (template: Project['template'] = 'modern') => {
  const p = { ...sampleProject(), template }
  return setEntryLogo(p, 'experience', entryOf(p).id, logo)
}
const images = (p: Project) =>
  layoutSheet(p, measure)
    .pages.flat()
    .flatMap((b) => b.items)
    .filter((i) => i.kind === 'image')

it('el logotipo se guarda, se cambia y se borra sin dejar restos', () => {
  const p = withLogo()
  expect(projectSchema.safeParse(p).success).toBe(true)
  expect(Object.keys(p.assets)).toEqual([entryOf(p).logo])
  const changed = setEntryLogo(p, 'experience', entryOf(p).id, logo)
  expect(Object.keys(changed.assets)).toEqual([entryOf(changed).logo])
  expect(setEntryLogo(p, 'experience', entryOf(p).id, null).assets).toEqual({})
  expect(removeEntry(p, 'experience', entryOf(p).id).assets).toEqual({})
})

it('sale junto a su entrada en las hojas de diseño, con su forma y sin pisar el texto', () => {
  for (const template of ['modern', 'art'] as const) {
    const [image] = images(withLogo(template))
    expect(image, template).toMatchObject({ kind: 'image', h: 9, w: 6.75 })
    const block = layoutSheet(withLogo(template), measure)
      .pages.flat()
      .find((b) => b.id === 'experience')!
    const name = block.items.find((i) => i.kind === 'text' && i.text.startsWith('Redes Ficticias'))
    if (name?.kind !== 'text' || image?.kind !== 'image') throw new Error('falta algo')
    expect(image.x).toBeCloseTo(block.x)
    expect(name.x - image.x).toBeGreaterThanOrEqual(9)
  }
})

it('las hojas que leen los filtros no llevan logotipos', () => {
  for (const template of ['ats', 'word'] as const) expect(images(withLogo(template))).toEqual([])
})

it('va dentro del PDF', async () => {
  const { bytes } = await buildPdf(withLogo(), fontFiles())
  const doc = await PDFDocument.load(bytes)
  const pictures = doc.context
    .enumerateIndirectObjects()
    .filter(
      ([, o]) =>
        o instanceof PDFRawStream &&
        (o.dict as PDFDict).get(PDFName.of('Subtype')) === PDFName.of('Image'),
    )
  expect(pictures).toHaveLength(1)
})

it('a la empresa solo viaja si se ve', () => {
  expect(Object.keys(onlyVisible(withLogo()).assets)).toHaveLength(1)
  expect(onlyVisible(withLogo('ats')).assets).toEqual({})
  const hidden = setSectionVisible(withLogo(), 'experience', false)
  expect(onlyVisible(hidden).assets).toEqual({})
})

it('se pone desde el formulario de la entrada', async () => {
  window.history.replaceState(null, '', '/#s-experience')
  await setLang('es')
  const project = withLogo()
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  render(<App store={store} />)
  expect(screen.getByText('Se ve en las hojas Moderna y Cuaderno.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Quitar el logotipo' }))
  expect(store.getState().project.assets).toEqual({})
})
