import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { existsSync } from 'node:fs'
import { App } from '../../src/app/App'
import { moveBlock, setBlockStyle } from '../../src/editor/blocks'
import { measure } from '../../src/render/measure'
import { setLang } from '../../src/i18n'
import { createProjectStore } from '../../src/store/projectStore'
import { JPEG_30x40 } from './jpeg'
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

const go = async (name: string) => {
  window.location.hash = name
  await waitFor(() => expect(window.location.hash).toBe(`#${name}`))
}
const choice = (name: string) => screen.getByRole('radio', { name })
const saved = (project = sampleProject()) => ({ revision: 1, project })

it('lo primero es elegir hoja, entre cuatro, con la clásica marcada', async () => {
  const { store } = await renderLoaded()
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('¿Qué hoja quieres?')
  expect(screen.getAllByRole('radio').map((r) => r.getAttribute('value'))).toEqual([
    'ats',
    'word',
    'modern',
    'art',
  ])
  expect(choice('Clásica')).toBeChecked()
  expect(choice('Moderna')).toHaveAccessibleDescription(/columnas/)
  await userEvent.click(choice('Moderna'))
  expect(store.getState().project.template).toBe('modern')
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('A qué te dedicas')
  await userEvent.click(screen.getByRole('button', { name: 'Hago un doctorado' }))
  expect(store.getState().project.template).toBe('modern')
})

it('sin nombre las miniaturas son imágenes ya hechas; con nombre, tu hoja', async () => {
  const { container, unmount } = await renderLoaded()
  const thumbs = () => [...container.querySelectorAll('[data-thumb]')]
  expect(thumbs()).toHaveLength(4)
  for (const [i, template] of ['ats', 'word', 'modern', 'art'].entries()) {
    expect(thumbs()[i]).toHaveAttribute('aria-hidden', 'true')
    const image = thumbs()[i]!.querySelector('img')!
    expect(image).toHaveAttribute('src', `/thumbs/${template}-es.webp`)
    for (const lang of ['es', 'ca', 'en'])
      expect(existsSync(`public/thumbs/${template}-${lang}.webp`)).toBe(true)
  }
  unmount()

  const mine = await renderLoaded(saved())
  await go('template')
  const first = mine.container.querySelector('[data-thumb]')
  expect(first).toHaveTextContent('Júlia Soler')
  expect(first!.querySelector('img')).toBeNull()
})

it('cambiar de hoja no pierde nada y se puede deshacer', async () => {
  const { store } = await renderLoaded(saved())
  await go('template')
  const before = store.getState().project
  await userEvent.click(choice('Cuaderno'))
  expect(store.getState().project).toEqual({ ...before, template: 'art' })
  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(store.getState().project).toEqual(before)
})

it('el aviso de los filtros solo sale en la clásica', async () => {
  const project = sampleProject()
  project.layout.photo = { assetId: 'f', visible: true, position: null }
  project.assets = { f: { mime: 'image/jpeg', data: JPEG_30x40 } }
  await renderLoaded(saved(project))
  await go('photo')
  expect(screen.getByText(/filtros automáticos/)).toBeInTheDocument()
  await go('template')
  await userEvent.click(choice('Compacta'))
  await go('photo')
  expect(screen.queryByText(/filtros automáticos/)).not.toBeInTheDocument()
  // en moderna hay columnas a propósito: tampoco se avisa
  await go('template')
  await userEvent.click(choice('Moderna'))
  expect(screen.queryByText(/filtros automáticos/)).not.toBeInTheDocument()
})

it('la compacta avisa si no cabe en una página', async () => {
  const project = sampleProject()
  const experience = project.sections.find((s) => s.kind === 'experience')!
  if (experience.kind === 'experience')
    experience.entries = Array.from({ length: 12 }, (_, i) => ({
      ...experience.entries[0]!,
      id: `e${i}`,
    }))
  await renderLoaded(saved(project))
  await go('download')
  expect(screen.queryByText(/pensada para una página/)).not.toBeInTheDocument()
  await go('template')
  await userEvent.click(choice('Compacta'))
  await go('download')
  expect(screen.getByText(/pensada para una página/)).toBeInTheDocument()
})

it('el color por defecto del bloque se llama según la hoja', async () => {
  await renderLoaded(saved({ ...sampleProject(), template: 'modern' }))
  await userEvent.click(screen.getByRole('button', { name: 'Bloque Perfil' }))
  expect(screen.getByRole('button', { name: 'El de la hoja' })).toBeInTheDocument()
})

it('si has colocado algo a mano, avisa de que los bloques no se recolocan', async () => {
  const { store } = await renderLoaded(saved())
  await go('template')
  expect(screen.queryByText(/se quedan donde están/)).not.toBeInTheDocument()
  store.getState().update((p) => setBlockStyle(p, measure, 'summary', { frame: true }))
  expect(screen.queryByText(/se quedan donde están/)).not.toBeInTheDocument()
  store.getState().update((p) => moveBlock(p, measure, 'summary', { page: 0, col: 0, y: 200 }))
  expect(await screen.findByText(/se quedan donde están/)).toBeInTheDocument()
})

it('en la primera visita no pinta otra pregunta mientras carga', () => {
  localStorage.clear()
  render(<App store={createProjectStore(memoryStorage().storage)} />)
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('¿Qué hoja quieres?')
})

it('publicada en una subcarpeta, las miniaturas salen de ella', async () => {
  vi.stubEnv('BASE_URL', '/CriVell/')
  const { container, unmount } = await renderLoaded()
  expect(container.querySelector('[data-thumb] img')).toHaveAttribute(
    'src',
    '/CriVell/thumbs/ats-es.webp',
  )
  unmount()
  vi.unstubAllEnvs()
})
