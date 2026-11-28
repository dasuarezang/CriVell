import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'
import { setHeader, setSectionVisible } from '../../src/model/operations'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'

beforeEach(() => setLang('es'))

const storage = (read?: () => Promise<unknown>) => {
  const { storage: base } = memoryStorage()
  return read ? { ...base, read: async () => ({ value: await read(), revision: 0 }) } : base
}

async function renderLoaded(source = storage()) {
  const store = createProjectStore(source)
  await store.getState().load('es')
  const view = render(<App store={store} />)
  return { store, ...view }
}

const sheet = () => screen.getByRole('region', { name: 'Tu hoja' })
const nameField = () => screen.getByRole('textbox', { name: '¿Cómo te llamas?' })

it('la cabecera es solo el nombre y el selector de idioma, sin lemas', async () => {
  await renderLoaded()
  expect(screen.getByRole('banner')).toHaveTextContent(/^CriVellCastellanoCatalàEnglish$/)
  expect(sheet()).toHaveTextContent('Tu nombre')
})

it('hasta que no carga no deja escribir', () => {
  render(<App store={createProjectStore(storage())} />)
  expect(nameField()).toBeDisabled()
  expect(screen.getByRole('status')).toHaveTextContent('Abriendo tu CV')
  expect(screen.getByRole('checkbox', { name: 'Proyectos' })).toBeDisabled()
})

it('el nombre escrito va a la hoja y al CV', async () => {
  const { store } = await renderLoaded()
  await userEvent.type(nameField(), 'Júlia Soler')
  expect(within(sheet()).getByText('Júlia Soler')).toBeInTheDocument()
  expect(store.getState().project.header.name).toBe('Júlia Soler')
})

it('muestra lo que ya estaba guardado', async () => {
  const { store, unmount } = await renderLoaded()
  unmount()
  act(() => {
    store
      .getState()
      .update((p) => setSectionVisible(setHeader(p, { name: 'Pau' }), 'projects', false))
  })
  render(<App store={store} />)
  expect(nameField()).toHaveValue('Pau')
  expect(screen.getByRole('checkbox', { name: 'Proyectos' })).not.toBeChecked()
  expect(within(sheet()).queryByText('Proyectos')).not.toBeInTheDocument()
})

it('deshacer y rehacer están siempre a la vista', async () => {
  await renderLoaded()
  const undo = screen.getByRole('button', { name: 'Deshacer' })
  const redo = screen.getByRole('button', { name: 'Rehacer' })
  expect(undo).toBeDisabled()
  expect(redo).toBeDisabled()

  await userEvent.click(screen.getByRole('checkbox', { name: 'Proyectos' }))
  await userEvent.click(undo)
  expect(screen.getByRole('checkbox', { name: 'Proyectos' })).toBeChecked()
  await userEvent.click(redo)
  expect(screen.getByRole('checkbox', { name: 'Proyectos' })).not.toBeChecked()
})

it.each([
  ['sin datos', async () => undefined, 'Se guarda solo en este navegador.'],
  [
    'almacenamiento bloqueado',
    async () => {
      throw new Error('no')
    },
    'Este navegador no deja guardar. Si cierras la pestaña, se pierde.',
  ],
  [
    'CV ilegible',
    async () => 'basura',
    'No se ha podido abrir tu CV anterior. Queda una copia guardada.',
  ],
  [
    'versión más nueva',
    async () => ({ schemaVersion: 99 }),
    'Tu CV es de una versión más nueva de CriVell. Recarga la página; mientras, no se guarda.',
  ],
])('avisa del estado del guardado: %s', async (_name, read, message) => {
  await renderLoaded(storage(read))
  expect(screen.getByRole('status')).toHaveTextContent(message)
})

it('si un guardado falla lo dice sin dar la culpa al navegador', async () => {
  const disk = memoryStorage()
  await renderLoaded(disk.storage)
  disk.state.failing = true
  await userEvent.type(nameField(), 'a')
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(
      'No se ha podido guardar el último cambio',
    ),
  )
})

it('la hoja de ejemplo se mira sin tocar lo escrito', async () => {
  const { store } = await renderLoaded()
  await userEvent.type(nameField(), 'Pau')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Ver una hoja de ejemplo' }))
  expect(sheet()).toHaveTextContent('Filtro FIR para audio')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Proyectos' }))
  expect(sheet()).not.toHaveTextContent('Filtro FIR para audio')
  expect(store.getState().project.header.name).toBe('Pau')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Ver una hoja de ejemplo' }))
  expect(sheet()).toHaveTextContent('Pau')
})

it('cambiar de idioma traduce la portada', async () => {
  await renderLoaded()
  await userEvent.click(screen.getByRole('button', { name: 'English' }))
  expect(screen.getByRole('textbox', { name: 'What is your name?' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Your page' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
})

it('la portada no lleva adornos fijos', async () => {
  const { container } = await renderLoaded()
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  expect(container.querySelector('mark')).toBeNull()
})
