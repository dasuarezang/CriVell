// @vitest-environment node
import { setPhoto, setSectionVisible } from '../../src/model/operations'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

// La hoja clásica está aprobada: si esta foto cambia, ha cambiado su aspecto.
it('la hoja clásica no cambia', () => {
  let project = setSectionVisible(sampleProject(), 'awards', true)
  project = setPhoto(project, { mime: 'image/jpeg', data: JPEG_30x40 })
  project.header.name = 'Júlia Soler'
  const { pages, photo } = layoutSheet(project, measure)
  const round = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)
  expect(JSON.stringify({ pages, photo }, round, 1)).toMatchSnapshot()
})
