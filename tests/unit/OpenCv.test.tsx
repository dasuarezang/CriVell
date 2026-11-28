import { fireEvent, waitFor, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import * as files from '../../src/export/download'
import { envelope } from '../../src/export/payload'
import { setLang } from '../../src/i18n'
import type { Project } from '../../src/model/schema'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

vi.mock('../../src/export/download', async (original) => ({
  ...(await original<typeof files>()),
  downloadBackup: vi.fn(),
}))

beforeEach(async () => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
  await setLang('es')
})

async function renderApp(project?: Project) {
  const disk = memoryStorage(project && { revision: 1, project })
  const store = createProjectStore(disk.storage)
  await store.getState().load('es')
  render(<App store={store} />)
  return store
}

const saved = (): Project => {
  const project = sampleProject()
  project.header.name = 'Núria Vidal'
  return project
}
const file = (content: string, name = 'cv.crivell.json') => new File([content], name)
const choose = (chosen: File) => userEvent.upload(screen.getByTestId('open-cv'), chosen)
const drop = (chosen: File) => {
  const dataTransfer = { types: ['Files'], files: [chosen] }
  const over = fireEvent.dragOver(document.body, { dataTransfer })
  const dropped = fireEvent.drop(document.body, { dataTransfer })
  // false: se ha llamado a preventDefault, el navegador no abre el archivo
  return { over, dropped }
}
const name = () => screen.findByRole('textbox', { name: 'Nombre y apellidos' })
const click = (label: string) => userEvent.click(screen.getByRole('button', { name: label }))

it('sin nada escrito, abre directamente y va a la primera pregunta con datos', async () => {
  await renderApp()
  await choose(file(envelope(saved())))
  expect(await name()).toHaveValue('Núria Vidal')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(screen.getByText('CV abierto.')).toBeInTheDocument()
})

it('con algo escrito pide confirmación, y Cancelar no cambia nada', async () => {
  const store = await renderApp(sampleProject())
  const before = store.getState().project
  drop(file(envelope(saved())))
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('cv.crivell.json')
  const cancel = screen.getByRole('button', { name: 'Cancelar' })
  await waitFor(() => expect(cancel).toHaveFocus())
  await click('Guardar antes una copia')
  expect(files.downloadBackup).toHaveBeenCalledWith(before)
  await click('Cancelar')
  expect(store.getState().project).toBe(before)
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})

it('al aceptar sustituye en un paso y Deshacer lo recupera', async () => {
  const store = await renderApp(sampleProject())
  const before = store.getState().project
  const target = saved()
  drop(file(envelope(target)))
  await screen.findByRole('alertdialog')
  await click('Abrir y sustituir')
  expect(store.getState().project).toEqual(target)
  await click('Deshacer')
  expect(store.getState().project).toEqual(before)
  expect(store.getState().canUndo).toBe(false)
})

it.each([
  ['hola', /no es un CV de CriVell/],
  ['{"app":"crivell","project":{"schemaVersion":1}}', /está dañado/],
  ['{"app":"crivell","project":{"schemaVersion":99}}', /versión más nueva/],
])('si no se puede abrir avisa y no cambia nada: %s', async (content, message) => {
  const store = await renderApp(sampleProject())
  const before = store.getState().project
  drop(file(content))
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  expect(store.getState().project).toBe(before)
  await click('Cerrar')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('soltar un archivo nunca deja que el navegador lo abra', async () => {
  await renderApp(sampleProject())
  expect(drop(file('hola', 'foto.png'))).toEqual({ over: false, dropped: false })
})

it('arrastrar texto no se toca', async () => {
  await renderApp(sampleProject())
  expect(fireEvent.dragOver(document.body, { dataTransfer: { types: ['text/plain'] } })).toBe(true)
})
