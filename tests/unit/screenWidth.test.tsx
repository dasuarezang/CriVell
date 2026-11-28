import { render } from '@testing-library/react'
import { setLang } from '../../src/i18n'
import type { FontName } from '../../src/render/measure'
import { measure, PT_TO_MM } from '../../src/render/measure'
import { SheetView } from '../../src/render/SheetView'
import { sampleProject } from './sample'

beforeEach(() => setLang('es'))

it('cada línea de la pantalla ocupa justo lo que ocupará en el PDF, en cualquier sistema', () => {
  const { container } = render(<SheetView project={sampleProject()} label="hoja" />)
  const texts = [...container.querySelectorAll('svg text')]
  expect(texts.length).toBeGreaterThan(5)
  for (const node of texts) {
    const font: FontName = node.hasAttribute('font-weight')
      ? 'bold'
      : node.hasAttribute('font-style')
        ? 'italic'
        : 'regular'
    const size = Number(node.getAttribute('font-size')) / PT_TO_MM
    expect(Number(node.getAttribute('textLength'))).toBeCloseTo(
      measure(node.textContent!, font, size),
      2,
    )
  }
})
