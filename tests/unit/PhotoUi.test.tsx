import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { prepareImage } from '../../src/editor/image'
import { setLang } from '../../src/i18n'
import { setPhoto } from '../../src/model/operations'
import { createProjectStore } from '../../src/store/projectStore'
import { JPEG_30x40 } from './jpeg'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

beforeEach(async () => {
  window.history.replaceState(null, '', '/#photo')
  await setLang('es')
})

async function renderApp(photo = true) {
  const base = sampleProject()
  const project = photo ? setPhoto(base, { mime: 'image/jpeg', data: JPEG_30x40 }) : base
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  render(<App store={store} />)
  const position = () => store.getState().project.layout.photo.position
  return { store, position }
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('rechaza lo que no es una imagen, lo que pesa demasiado y lo que no se abre', async () => {
  const file = (type: string, size = 10) => {
    const f = new File(['x'], 'a', { type })
    Object.defineProperty(f, 'size', { value: size })
    return f
  }
  expect(await prepareImage(file('text/plain'))).toEqual({ ok: false, reason: 'type' })
  expect(await prepareImage(file('image/jpeg', 16_000_000))).toEqual({ ok: false, reason: 'size' })
  expect(await prepareImage(file('image/heic'))).toEqual({ ok: false, reason: 'broken' })
})

it('un archivo que no vale avisa y deja el CV igual', async () => {
  const { store } = await renderApp(false)
  const before = store.getState().project
  const input = screen.getByLabelText('Elegir una foto')
  fireEvent.change(input, { target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] } })
  expect(await screen.findByRole('alert')).toHaveTextContent('no es una imagen')
  expect(store.getState().project).toBe(before)
  expect(screen.queryByText(/filtros automáticos/)).not.toBeInTheDocument()
})

it('con foto avisa de los filtros y deja ocultarla o quitarla', async () => {
  const { store } = await renderApp()
  expect(screen.getByRole('img', { name: 'Tu foto' })).toBeInTheDocument()
  expect(screen.getByText(/filtros automáticos/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Mostrar la foto en el CV' }))
  expect(screen.queryByRole('img', { name: 'Tu foto' })).not.toBeInTheDocument()
  await click('Borrar la foto')
  expect(store.getState().project.assets).toEqual({})
})

it('en la hoja se mueve con las flechas y cambia de tamaño y giro', async () => {
  const { store, position } = await renderApp()
  const photo = screen.getByRole('button', { name: 'Bloque Foto' })
  photo.focus()
  await userEvent.keyboard('{ArrowLeft}{ArrowDown}')
  expect(position()).toMatchObject({ x: 163, y: 17 })
  await userEvent.click(photo)
  fireEvent.change(screen.getByRole('slider', { name: 'Tamaño' }), { target: { value: '45' } })
  fireEvent.change(screen.getByRole('slider', { name: 'Giro' }), { target: { value: '-12' } })
  expect(position()).toMatchObject({ width: 45, rotation: -12 })
  await click('Devolverla a su sitio')
  expect(position()).toBeNull()
  await click('Quitarla de la hoja')
  expect(store.getState().project.layout.photo.visible).toBe(false)
  expect(Object.keys(store.getState().project.assets)).toHaveLength(1)
})

it('si tapa texto avisa sin impedirlo', async () => {
  await renderApp()
  expect(screen.queryByText(/está tapando texto/)).not.toBeInTheDocument()
  screen.getByRole('button', { name: 'Bloque Foto' }).focus()
  await userEvent.keyboard('{ArrowLeft}'.repeat(80))
  expect(screen.getByText(/está tapando texto/)).toBeInTheDocument()
})

it('el dedo no mueve una foto sin elegir; el ratón la arrastra de una vez', async () => {
  const { store, position } = await renderApp()
  const slide = (pointerType: string) => {
    const at = { pointerId: 1, pointerType, button: 0, clientX: 150, clientY: 10 }
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Bloque Foto' }), at)
    fireEvent.pointerMove(window, { ...at, clientX: 90, clientY: 90 })
    fireEvent.pointerMove(window, { ...at, clientX: 50, clientY: 90 })
    fireEvent.pointerUp(window, { ...at, clientX: 50, clientY: 90 })
  }
  slide('touch')
  expect(position()).toBeNull()
  slide('mouse')
  expect(position()).not.toBeNull()
  await click('Deshacer')
  expect(position()).toBeNull()
  expect(store.getState().canUndo).toBe(false)
})
