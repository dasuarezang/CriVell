import { render, screen, within } from '@testing-library/react'
import { setLang } from '../../src/i18n'
import { createProject } from '../../src/model/create'
import { SheetView } from '../../src/render/SheetView'
import { sampleProject } from './sample'

beforeEach(() => setLang('es'))

it('la hoja tiene nombre y cada apartado es un grupo con el suyo', () => {
  render(<SheetView project={sampleProject()} label="Tu hoja" />)
  const sheet = screen.getByRole('region', { name: 'Tu hoja' })
  expect(within(sheet).getByRole('group', { name: 'Tus datos' })).toHaveTextContent('Júlia Soler')
  expect(within(sheet).getByRole('group', { name: 'Educación' })).toHaveTextContent(
    'Universidad Inventada',
  )
})

it('sin nombre enseña dónde irá', () => {
  render(<SheetView project={createProject('es')} label="Tu hoja" />)
  expect(screen.getByText('Tu nombre')).toBeInTheDocument()
})

it('dibuja una hoja A4 por página', () => {
  const p = sampleProject()
  p.layout.blocks = [
    {
      id: 'skills',
      sectionId: 'skills',
      entryId: null,
      page: 1,
      col: 0,
      span: 12,
      y: 20,
      style: { frame: false, titleAlign: 'left', accent: null },
    },
  ]
  const { container } = render(<SheetView project={p} label="Tu hoja" />)
  const sheets = container.querySelectorAll('svg')
  expect(sheets).toHaveLength(2)
  expect(sheets[0]).toHaveAttribute('viewBox', '0 0 210 297')
})
