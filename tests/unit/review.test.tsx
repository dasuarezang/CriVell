import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { detachEntry, moveBlock, movePhoto } from '../../src/editor/blocks'
import { setLang } from '../../src/i18n'
import { removeEntry, setPhoto } from '../../src/model/operations'
import { repair } from '../../src/model/repair'
import { projectSchema, type Project } from '../../src/model/schema'
import { PAGE } from '../../src/render/grid'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { createProjectStore } from '../../src/store/projectStore'
import { JPEG_30x40 } from './jpeg'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

beforeEach(async () => {
  window.history.replaceState(null, '', '/#name')
  await setLang('es')
})

/** Experiencia tan larga que empieza en una hoja y sigue en la siguiente. */
function long(): Project {
  const p = sampleProject()
  const section = p.sections.find((s) => s.id === 'experience')!
  if (section.kind === 'experience')
    section.entries = Array.from({ length: 40 }, (_, i) => ({
      ...section.entries[0]!,
      id: `x${i}`,
    }))
  return p
}

async function renderApp(project: Project) {
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  render(<App store={store} />)
  return store
}

const parts = () => screen.getAllByRole('button', { name: 'Bloque Experiencia' })

it('coger y soltar la segunda parte de un bloque partido no lo mueve', async () => {
  const store = await renderApp(long())
  expect(parts().length).toBeGreaterThan(1)
  parts()[1]!.focus()
  await userEvent.keyboard('{Enter}{Enter}')
  expect(store.getState().project.layout.blocks).toEqual([])
})

it('tirar del borde de la segunda parte cambia el ancho sin cambiarlo de hoja', async () => {
  const store = await renderApp(long())
  const start = layoutSheet(store.getState().project, measure)
    .pages.flat()
    .find((b) => b.id === 'experience')!
  await userEvent.click(parts()[1]!)
  const edge = parts()[1]!.parentElement!.querySelector('[data-edge=right]')!
  const at = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 190, clientY: 10 }
  fireEvent.pointerDown(edge, at)
  // sin diseño real la hoja mide 1 px de ancho: 0,5 px son la mitad de la hoja
  fireEvent.pointerMove(window, { ...at, clientX: 0.5 })
  fireEvent.pointerUp(window, { ...at, clientX: 0.5 })
  const stored = store.getState().project.layout.blocks.find((b) => b.id === 'experience')!
  expect(stored.span).toBeLessThan(12)
  expect(stored.page).toBe(start.page)
  expect(stored.y).toBeCloseTo(start.y, 1)
})

it('la última entrada que queda dentro no se saca: el apartado perdería su título', async () => {
  const p = sampleProject()
  expect(detachEntry(p, measure, 'skills', 's1')).toBe(p)
  const store = await renderApp(p)
  await userEvent.click(screen.getByRole('button', { name: 'Bloque Habilidades' }))
  expect(screen.queryByRole('button', { name: /Sacar aparte/ })).not.toBeInTheDocument()
  expect(store.getState().canUndo).toBe(false)
})

const asset = { mime: 'image/jpeg', data: JPEG_30x40 }

/** Un JPEG de mentira con las medidas pedidas: solo se lee la cabecera. */
function jpeg(width: number, height: number) {
  const bytes = atob(JPEG_30x40)
  const at = bytes.indexOf('\xff\xc0') + 5
  const size = String.fromCharCode(height >> 8, height & 255, width >> 8, width & 255)
  return { mime: 'image/jpeg', data: btoa(bytes.slice(0, at) + size + bytes.slice(at + 4)) }
}

it('al cambiar de foto, la nueva sigue dentro de la hoja', () => {
  const low = movePhoto(setPhoto(sampleProject(), jpeg(400, 100)), measure, {
    page: 0,
    x: 120,
    y: 270,
    width: 80,
    rotation: 0,
  })
  const tall = setPhoto(low, jpeg(100, 400))
  const { photo } = layoutSheet(tall, measure)
  expect(photo!.y + photo!.h).toBeLessThanOrEqual(PAGE.height + 0.01)
  expect(photo!.x + photo!.w).toBeLessThanOrEqual(PAGE.width + 0.01)
})

it('una foto muy alargada no ocupa media hoja de salida', () => {
  const { photo, pages } = layoutSheet(setPhoto(sampleProject(), jpeg(30, 600)), measure)
  expect(photo!.h).toBeLessThanOrEqual(60)
  expect(pages[0]!.length).toBeGreaterThan(1)
  expect(layoutSheet(setPhoto(sampleProject(), asset), measure).photo!.w).toBe(30)
})

it('lo que quede suelto al juntar dos pestañas se limpia en vez de descartarlo todo', () => {
  const p = long()
  const detached = detachEntry(p, measure, 'experience', 'x1')
  const removed = removeEntry(p, 'experience', 'x1')
  const wide = moveBlock(p, measure, 'skills', { page: 0, col: 0, y: 200, span: 6 })
  const broken: Project = {
    ...removed,
    layout: {
      ...removed.layout,
      blocks: [
        ...detached.layout.blocks,
        ...wide.layout.blocks
          .filter((b) => b.id === 'skills')
          .map((b) => ({ ...b, id: 'languages', sectionId: 'languages', col: 8, span: 9 })),
      ].filter((b, i, all) => all.findLastIndex((o) => o.id === b.id) === i),
    },
  }
  expect(projectSchema.safeParse(broken).success).toBe(false)
  const fixed = repair(broken)
  expect(projectSchema.safeParse(fixed).success).toBe(true)
  expect(fixed.layout.blocks.some((b) => b.entryId === 'x1')).toBe(false)
  expect(fixed.layout.blocks.find((b) => b.id === 'languages')).toMatchObject({ col: 8, span: 4 })
  expect(repair(p)).toBe(p)
})
