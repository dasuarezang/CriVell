// @vitest-environment node
import { createProject } from '../../src/model/create'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { sampleCv } from '../../scripts/sampleCv'

// Si esto cambia, las imágenes de public/thumbs ya no enseñan las hojas como son: hay que rehacerlas
// con `node scripts/thumbs.mjs` y actualizar esta foto con `npx vitest run -u thumbs`.
it.each(['ats', 'word', 'modern', 'art'] as const)('la miniatura de %s está al día', (template) => {
  const round = (key: string, v: unknown) =>
    key === 'id' ? undefined : typeof v === 'number' ? Math.round(v * 10) / 10 : v
  const project = { ...sampleCv(createProject('es'), 'es'), template }
  const { pages, backgrounds } = layoutSheet(project, measure)
  expect(JSON.stringify({ pages, backgrounds }, round)).toMatchSnapshot()
})
