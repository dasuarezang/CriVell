/** Los menores que quedaron aplazados en las revisiones de las fases 4 y 5. */
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import JSZip from 'jszip'
import { App } from '../../src/app/App'
import { escapeTex } from '../../src/export/tex'
import { setLang } from '../../src/i18n'
import { TooBig } from '../../src/import/inflate'
import { zipEntries } from '../../src/import/zip'
import { addPiece, newSticker } from '../../src/model/decor'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

const tex = (value: string) => escapeTex(value, new Set())

it('LaTeX no junta signos en otro distinto', () => {
  expect(tex('¡Ya!‘')).not.toContain('!`')
  expect(tex('¿Sí?‘')).not.toContain('?`')
  expect(tex('uno,, dos')).not.toContain(',,')
  expect(tex("a''b")).not.toContain("''")
})

it('un zip que promete de más se corta entre todas sus partes, no una a una', async () => {
  const zip = new JSZip()
  const big = new Uint8Array(25 * 1024 * 1024)
  zip.file('a', big)
  zip.file('b', big)
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  const [a, b] = zipEntries(bytes)
  await expect(a!.read()).resolves.toHaveLength(big.length)
  await expect(b!.read()).rejects.toBeInstanceOf(TooBig)
})

describe('en el editor', () => {
  beforeEach(async () => {
    window.history.replaceState(null, '', '/#name')
    await setLang('es')
  })

  async function renderSheet() {
    const project = addPiece(sampleProject(), newSticker('star', { page: 0, x: 100, y: 100 }))
    const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
    await store.getState().load('es')
    render(<App store={store} />)
    return store
  }

  it('al girar hacia atrás la vuelta se queda entre -180 y 180', async () => {
    const store = await renderSheet()
    const piece = screen.getByRole('button', { name: 'Pieza Estrella' })
    for (let i = 0; i < 37; i += 1) fireEvent.keyDown(piece, { key: 'R' })
    expect(store.getState().project.layout.decor[0]!.rotation).toBe(175)
    fireEvent.keyDown(piece, { key: '=' })
    expect(store.getState().project.layout.decor[0]).toMatchObject({ width: 32 })
  }, 30_000)

  it('la paleta se recorre con las flechas', async () => {
    await renderSheet()
    const bar = within(screen.getByRole('toolbar'))
    const text = bar.getByRole('button', { name: 'Texto' })
    text.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(bar.getByRole('button', { name: 'Apartados' })).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(bar.getByRole('button', { name: 'Fondo' })).toHaveFocus()
  })

  it('«Probar» no deja escapar el foco', async () => {
    await renderSheet()
    await userEvent.click(screen.getByRole('button', { name: 'Probar' }))
    const back = screen.getByRole('button', { name: 'Volver a editar' })
    await userEvent.tab()
    expect(back).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(back).toHaveFocus()
  })
})
