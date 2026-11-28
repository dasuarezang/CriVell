import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

beforeEach(async () => {
  window.history.replaceState(null, '', '/#name')
  await setLang('es')
})

async function renderSheet(project = sampleProject()) {
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  const view = render(<App store={store} />)
  const layout = () => store.getState().project.layout
  return { store, layout, ...view }
}

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
/** La hoja mide 210 × 297 en las pruebas: un píxel es un milímetro. */
function surface() {
  const element = screen.getByTestId('surface-0')
  element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 210, height: 297 }) as DOMRect
  return element
}
const at = (x: number, y: number) => ({ clientX: x, clientY: y, button: 0, pointerId: 1 })

it('las cinco categorías están a la vista', async () => {
  await renderSheet()
  const bar = screen.getByRole('toolbar', { name: 'Añadir a la hoja' })
  for (const name of ['Texto', 'Apartados', 'Dibujo', 'Pegatinas', 'Fondo'])
    expect(within(bar).getByRole('button', { name })).toBeInTheDocument()
})

it('una pegatina se pone con un toque, se mueve con las flechas y se quita', async () => {
  const { layout } = await renderSheet()
  await click('Pegatinas')
  await click('Estrella')
  expect(layout().decor).toMatchObject([{ kind: 'sticker', name: 'star', page: 0 }])
  const { x, y } = layout().decor[0]!
  const piece = screen.getByRole('button', { name: 'Pieza Estrella' })
  fireEvent.keyDown(piece, { key: 'ArrowRight' })
  fireEvent.keyDown(piece, { key: 'ArrowDown', shiftKey: true })
  expect(layout().decor[0]).toMatchObject({ x: x + 2, y: y + 10 })
  fireEvent.keyDown(piece, { key: 'r' })
  fireEvent.keyDown(piece, { key: '+' })
  expect(layout().decor[0]).toMatchObject({ rotation: 5, width: 32 })
  fireEvent.keyDown(piece, { key: 'Delete' })
  expect(layout().decor).toEqual([])
})

it('el texto suelto se escribe en su panel, se duplica y se pega al apartado', async () => {
  const { layout } = await renderSheet()
  await click('Texto')
  await click('Añadir texto')
  const field = screen.getByRole('textbox', { name: 'Texto de la pieza' })
  await userEvent.clear(field)
  await userEvent.type(field, 'Disponible en junio')
  expect(layout().decor[0]).toMatchObject({ kind: 'text', text: 'Disponible en junio' })
  await click('Duplicar')
  expect(layout().decor).toHaveLength(2)
  await click('Quitar')
  expect(layout().decor).toHaveLength(1)
})

it('se dibuja con el dedo o el ratón y la goma borra', async () => {
  const { layout } = await renderSheet()
  await click('Dibujo')
  await click('Boli')
  const page = surface()
  fireEvent.pointerDown(page, at(20, 270))
  fireEvent.pointerMove(page, at(60, 280))
  fireEvent.pointerMove(page, at(100, 270))
  fireEvent.pointerUp(page, at(100, 270))
  expect(layout().decor).toMatchObject([{ kind: 'stroke', tool: 'pen', x: 60, y: 275 }])
  await click('Goma')
  fireEvent.pointerDown(surface(), at(60, 280))
  fireEvent.pointerUp(surface(), at(60, 280))
  expect(layout().decor).toEqual([])
  await click('Terminar')
  expect(screen.queryByTestId('surface-0')).not.toBeInTheDocument()
})

it('con el sello, cada toque deja una copia', async () => {
  const { layout } = await renderSheet()
  await click('Pegatinas')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Sello: estampar varias veces' }))
  await click('Corazón')
  expect(layout().decor).toEqual([])
  for (const x of [30, 90, 150]) {
    fireEvent.pointerDown(surface(), at(x, 280))
    fireEvent.pointerUp(surface(), at(x, 280))
  }
  expect(layout().decor.map((d) => d.x)).toEqual([30, 90, 150])
})

it('los apartados se ponen y se quitan desde la paleta', async () => {
  const { store } = await renderSheet()
  await userEvent.click(
    within(screen.getByRole('toolbar')).getByRole('button', { name: 'Apartados' }),
  )
  await userEvent.click(
    within(screen.getByRole('group', { name: 'Apartados en la hoja' })).getByRole('checkbox', {
      name: 'Idiomas',
    }),
  )
  expect(store.getState().project.sections.find((s) => s.id === 'languages')!.visible).toBe(false)
})

it('fondo y hojas de más; en la Clásica se avisa de los filtros', async () => {
  const { layout } = await renderSheet()
  await click('Fondo')
  await click('Cuadriculado')
  expect(layout().background.kind).toBe('grid')
  expect(screen.getByText(/filtros de empresa/)).toBeInTheDocument()
  await click('Añadir hoja')
  expect(layout().extraPages).toBe(1)
  await click('Quitar la última hoja')
  expect(layout().extraPages).toBe(0)
})

it('Probar enseña la hoja limpia y avisa sin impedir nada', async () => {
  await renderSheet()
  await click('Fondo')
  await click('Kraft')
  await click('Probar')
  const dialog = screen.getByRole('dialog', { name: 'Así lo verá quien lo reciba' })
  expect(within(dialog).getByText(/leerá mal/)).toBeInTheDocument()
  expect(within(dialog).queryByRole('button', { name: /^Bloque/ })).not.toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Volver a editar' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
