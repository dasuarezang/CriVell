import { act, render, screen } from '@testing-library/react'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'
import { setTemplate } from '../../src/model/operations'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

async function open(hash: string) {
  window.history.replaceState(null, '', hash)
  await setLang('es')
  const store = createProjectStore(memoryStorage({ revision: 1, project: sampleProject() }).storage)
  await store.getState().load('es')
  const view = render(<App store={store} />)
  return { store, ...view }
}

it.each([
  ['/#start', 'pencil'],
  ['/#download', 'bear'],
])('en %s acompaña un dibujo propio, que no se lee en voz alta', async (hash, name) => {
  const { container } = await open(hash)
  const mascot = container.querySelector(`[data-mascot="${name}"]`)!
  expect(mascot).toHaveAttribute('aria-hidden', 'true')
  expect(screen.queryByRole('img', { name: /oso|lápiz/i })).not.toBeInTheDocument()
})

describe('al cambiar de hoja', () => {
  const animate = vi.fn()
  const motion = (reduce: boolean) =>
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: reduce && query.includes('reduce'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }))
  beforeEach(() => {
    animate.mockClear()
    Element.prototype.animate = animate
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete (Element.prototype as Partial<Element>).animate
  })

  it('la hoja se pasa como una página', async () => {
    motion(false)
    const { store } = await open('/#template')
    expect(animate).not.toHaveBeenCalled()
    act(() => store.getState().update((p) => setTemplate(p, 'modern')))
    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('sin movimiento si el sistema lo pide', async () => {
    motion(true)
    const { store } = await open('/#template')
    act(() => store.getState().update((p) => setTemplate(p, 'modern')))
    expect(animate).not.toHaveBeenCalled()
  })
})
