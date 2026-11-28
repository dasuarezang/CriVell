import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

beforeEach(async () => {
  window.history.replaceState(null, '', '/')
  await setLang('es')
})

async function renderLoaded(initial?: unknown) {
  const disk = memoryStorage(initial)
  const store = createProjectStore(disk.storage)
  await store.getState().load('es')
  const view = render(<App store={store} />)
  return { store, ...view }
}

const question = () => screen.getByRole('heading', { level: 2 })
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const field = (name: string) => screen.getByRole('textbox', { name })
const sheet = () => screen.getByRole('region', { name: 'Tu hoja' })
const saved = (project = sampleProject()) => ({ revision: 1, project })

it('después de la hoja pregunta a qué te dedicas', async () => {
  const { store } = await renderLoaded()
  await click('Siguiente')
  expect(question()).toHaveTextContent('¿A qué te dedicas o qué buscas?')
  await click('Hago un doctorado')
  expect(store.getState().project.cvType).toBe('phd')
  expect(question()).toHaveTextContent('¿Cómo te llamas?')
})

it('«otra cosa» rellena el titular', async () => {
  const { store } = await renderLoaded()
  await click('Siguiente')
  await userEvent.type(field('Otra cosa'), 'Hago fotografía de eventos')
  await click('Empezar')
  expect(store.getState().project.header.headline).toBe('Hago fotografía de eventos')
  expect(sheet()).toHaveTextContent('Hago fotografía de eventos')
})

it('todas las preguntas se pueden saltar, de principio a fin', async () => {
  await renderLoaded()
  const seen: string[] = [question().textContent]
  while (screen.queryByRole('button', { name: 'Siguiente' })) {
    await click('Siguiente')
    seen.push(question().textContent)
  }
  expect(seen).toEqual([
    '¿Qué hoja quieres?',
    '¿A qué te dedicas o qué buscas?',
    '¿Cómo te llamas?',
    '¿Qué quieres que se lea bajo tu nombre?',
    '¿Cómo te pueden contactar?',
    '¿Quieres añadir algún enlace?',
    'Cuéntalo en tres o cuatro líneas',
    '¿Quieres poner una foto?',
    '¿Qué apartados quieres?',
    '¿Dónde has trabajado?',
    '¿Qué has estudiado?',
    '¿Qué proyectos has hecho?',
    '¿Qué sabes usar?',
    '¿Qué idiomas hablas?',
    'Descarga tu CV',
  ])
})

it('Enter pasa a la siguiente y lo escrito está en la hoja', async () => {
  await renderLoaded()
  await click('Siguiente')
  await click('Siguiente')
  await userEvent.type(field('Nombre y apellidos'), 'Júlia Soler{Enter}')
  expect(question()).toHaveTextContent('¿Qué quieres que se lea bajo tu nombre?')
  expect(sheet()).toHaveTextContent('Júlia Soler')
  await waitFor(() => expect(field('Una línea')).toHaveFocus())
})

it('rellena contacto, enlaces y perfil', async () => {
  const { store } = await renderLoaded()
  window.location.hash = 'contact'
  await waitFor(() => expect(question()).toHaveTextContent('contactar'))
  await userEvent.type(field('Correo'), 'julia@ejemplo.com')
  await userEvent.type(field('Teléfono'), '600 000 000')
  await userEvent.type(field('Ciudad'), 'Girona')
  expect(field('Ciudad')).toHaveAccessibleDescription('Con la ciudad basta')
  await click('Siguiente')
  await click('Añadir un enlace')
  await userEvent.type(field('Nombre del enlace'), 'Portafolio')
  await userEvent.type(field('Dirección'), 'ejemplo.com/julia')
  await click('Siguiente')
  await userEvent.type(field('Tu perfil'), 'Busco prácticas.')
  const { header } = store.getState().project
  expect(header).toMatchObject({ email: 'julia@ejemplo.com', location: 'Girona' })
  expect(header.links).toMatchObject([{ label: 'Portafolio', url: 'ejemplo.com/julia' }])
  expect(sheet()).toHaveTextContent('Busco prácticas.')
  window.location.hash = 'links'
  await waitFor(() => expect(question()).toHaveTextContent('enlace'))
  await click('Quitar el enlace 1')
  expect(store.getState().project.header.links).toEqual([])
})

it('elegir apartados cambia las preguntas, y se puede añadir uno propio', async () => {
  const { store } = await renderLoaded(saved())
  window.location.hash = 'sections'
  await waitFor(() => expect(question()).toHaveTextContent('apartados'))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Educación' }))
  expect(sheet()).not.toHaveTextContent('Universidad Inventada')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Idioma del CV' }), 'en')
  expect(sheet()).toHaveTextContent('Experience')
  await click('Añadir un apartado propio')
  expect(question()).toHaveTextContent('Tu apartado')
  await userEvent.type(field('Título del apartado'), 'Otros datos')
  expect(store.getState().project.sections.at(-1)).toMatchObject({
    kind: 'custom',
    title: 'Otros datos',
  })
})

it('con un CV guardado vuelve a la última pregunta vista', async () => {
  const first = await renderLoaded(saved())
  expect(question()).toHaveTextContent('¿Cómo te llamas?')
  window.location.hash = 'contact'
  await waitFor(() => expect(question()).toHaveTextContent('contactar'))
  first.unmount()
  window.history.replaceState(null, '', '/')
  await renderLoaded(saved())
  expect(question()).toHaveTextContent('contactar')
})

it('el índice lleva a cualquier pregunta y atrás vuelve', async () => {
  await renderLoaded(saved())
  await userEvent.click(screen.getByText('Todas las preguntas'))
  await click('Idiomas')
  expect(question()).toHaveTextContent('¿Qué idiomas hablas?')
  act(() => window.history.back())
  await waitFor(() => expect(question()).toHaveTextContent('¿Cómo te llamas?'))
})

it('Ctrl+Z y Ctrl+Y deshacen y rehacen fuera de un campo', async () => {
  const { store } = await renderLoaded(saved())
  window.location.hash = 'sections'
  await waitFor(() => expect(question()).toHaveTextContent('apartados'))
  const box = screen.getByRole('checkbox', { name: 'Educación' })
  await userEvent.click(box)
  await userEvent.keyboard('{Control>}z{/Control}')
  expect(box).toBeChecked()
  await userEvent.keyboard('{Control>}y{/Control}')
  expect(box).not.toBeChecked()
  expect(store.getState().canRedo).toBe(false)
})

it('en pantallas pequeñas se elige entre preguntas y hoja', async () => {
  await renderLoaded()
  const questions = screen.getByRole('button', { name: 'Preguntas' })
  const page = screen.getByRole('button', { name: 'Tu hoja' })
  expect(questions).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(page)
  expect(page).toHaveAttribute('aria-pressed', 'true')
})

it('la descarga dice cuánto ocupa y avisa de lo que no saldrá', async () => {
  const project = sampleProject()
  project.header.name = 'Júlia 🙂'
  await renderLoaded(saved(project))
  window.location.hash = 'download'
  await waitFor(() => expect(question()).toHaveTextContent('Descarga tu CV'))
  expect(screen.getByText('Ocupa 1 página.')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('🙂')
  expect(screen.getByRole('button', { name: 'Descargar PDF' })).toBeEnabled()
})
