import { fireEvent, render, screen } from '@testing-library/react'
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
  render(<App store={store} />)
  const stored = (id: string) => store.getState().project.layout.blocks.find((b) => b.id === id)
  return { store, stored }
}

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const block = (name: string) => screen.getByRole('button', { name: `Bloque ${name}` })
const reset = () => screen.queryByRole('button', { name: 'Volver a la hoja original' })

it('al elegir un bloque se ve su panel y se le puede cambiar el aspecto', async () => {
  const { stored } = await renderSheet()
  expect(reset()).not.toBeInTheDocument()
  await click('Bloque Habilidades')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Con recuadro' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Título centrado' }))
  await click('Azul')
  expect(stored('skills')!.style).toEqual({
    frame: true,
    titleAlign: 'center',
    accent: '#2b4c9b',
  })
  expect(screen.getByRole('button', { name: 'Azul' })).toHaveAttribute('aria-pressed', 'true')
  await click('Cerrar el panel')
  expect(screen.queryByRole('checkbox', { name: 'Con recuadro' })).not.toBeInTheDocument()
})

it('volver a la hoja original solo aparece si algo ha cambiado de sitio', async () => {
  const { store } = await renderSheet()
  await click('Bloque Habilidades')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Con recuadro' }))
  await userEvent.click(reset()!)
  expect(store.getState().project.layout.blocks).toEqual([])
  expect(reset()).not.toBeInTheDocument()
})

it('ocultar quita el apartado de la hoja', async () => {
  const { store } = await renderSheet()
  await click('Bloque Habilidades')
  await click('Ocultar apartado')
  expect(store.getState().project.sections.find((s) => s.id === 'skills')!.visible).toBe(false)
  expect(screen.queryByRole('button', { name: 'Bloque Habilidades' })).not.toBeInTheDocument()
})

it('una entrada se puede sacar aparte y devolver', async () => {
  const project = sampleProject()
  const section = project.sections.find((s) => s.id === 'projects')!
  if (section.kind === 'projects')
    section.entries.push({ ...section.entries[0]!, id: 'p2', title: 'Antena' })
  const { stored } = await renderSheet(project)
  await click('Bloque Proyectos')
  await click('Sacar aparte Filtro FIR')
  expect(stored('projects:p1')).toBeDefined()
  await click('Bloque Proyectos: Filtro FIR')
  expect(screen.queryByRole('checkbox', { name: 'Título centrado' })).not.toBeInTheDocument()
  await click('Devolver a su apartado')
  expect(stored('projects:p1')).toBeUndefined()
})

it('con teclado: Enter coge, las flechas mueven y Enter suelta en un solo paso', async () => {
  const { store, stored } = await renderSheet()
  block('Habilidades').focus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByText(/Has cogido Habilidades/)).toBeInTheDocument()
  await userEvent.keyboard('{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}{ArrowRight}{ArrowDown}')
  expect(store.getState().project.layout.blocks).toEqual([])
  expect(screen.getByText(/Columna 2, ancho 10/)).toBeInTheDocument()
  expect(block('Habilidades')).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(stored('skills')).toMatchObject({ col: 1, span: 10 })
  expect(screen.getByText('Soltado.')).toBeInTheDocument()
  await click('Deshacer')
  expect(store.getState().project.layout.blocks).toEqual([])
  expect(store.getState().canUndo).toBe(false)
})

it('con teclado, Escape lo deja como estaba', async () => {
  const { store } = await renderSheet()
  block('Idiomas').focus()
  await userEvent.keyboard('{Enter}{ArrowUp}{Escape}')
  expect(screen.getByText('Se queda como estaba.')).toBeInTheDocument()
  expect(store.getState().project.layout.blocks).toEqual([])
})

it('subir con teclado adelanta al bloque de encima de una sola pulsación', async () => {
  const { stored } = await renderSheet()
  block('Idiomas').focus()
  await userEvent.keyboard('{Enter}{ArrowUp}{Enter}')
  expect(stored('languages')!.y).toBeLessThanOrEqual(stored('skills')!.y)
})

it('poner dos bloques en paralelo avisa de los filtros, sin impedirlo', async () => {
  const { store } = await renderSheet()
  const warning = /filtros automáticos/
  expect(screen.queryByText(warning)).not.toBeInTheDocument()
  block('Habilidades').focus()
  const narrow = '{Shift>}' + '{ArrowLeft}'.repeat(6) + '{/Shift}'
  await userEvent.keyboard(`{Enter}${narrow}{Enter}`)
  block('Idiomas').focus()
  await userEvent.keyboard(
    `{Enter}${narrow}${'{ArrowRight}'.repeat(6)}${'{ArrowUp}'.repeat(8)}{Enter}`,
  )
  expect(screen.getByText(warning)).toBeInTheDocument()
  expect(store.getState().project.layout.blocks.length).toBeGreaterThan(0)
})

it('doble clic en un bloque lleva a su pregunta', async () => {
  await renderSheet()
  await userEvent.dblClick(block('Habilidades'))
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('¿Qué sabes usar?')
  await click('Ir a su pregunta')
  await userEvent.dblClick(block('Tus datos'))
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('¿Cómo te llamas?')
})

it('el dedo sobre un bloque no lo arrastra; el ratón sí', async () => {
  const { store } = await renderSheet()
  const slide = (pointerType: string) => {
    const at = { pointerId: 1, pointerType, button: 0, clientX: 10, clientY: 10 }
    fireEvent.pointerDown(block('Idiomas'), at)
    fireEvent.pointerMove(window, { ...at, clientX: 90, clientY: 90 })
    fireEvent.pointerUp(window, { ...at, clientX: 90, clientY: 90 })
  }
  slide('touch')
  expect(store.getState().project.layout.blocks).toEqual([])
  slide('mouse')
  expect(store.getState().project.layout.blocks.length).toBeGreaterThan(0)
})
