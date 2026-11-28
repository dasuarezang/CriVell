import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Download } from '../../src/app/questions/Download'
import * as files from '../../src/export/download'
import { onlyVisible } from '../../src/export/visible'
import { setLang } from '../../src/i18n'
import { setSectionVisible } from '../../src/model/operations'
import { sampleProject } from './sample'

vi.mock('../../src/export/download', async (original) => ({
  ...(await original<typeof files>()),
  downloadPdf: vi.fn(async () => ({ missing: [] })),
  downloadDocx: vi.fn(async () => {}),
  downloadBackup: vi.fn(),
}))

const project = setSectionVisible(sampleProject(), 'languages', false)

beforeEach(async () => {
  vi.clearAllMocks()
  await setLang('es')
  render(<Download project={project} update={() => {}} next={() => {}} />)
})

const option = (name: RegExp) => screen.getByRole('radio', { name })
const include = () => screen.getByRole('checkbox', { name: 'Incluir datos para editar' })
const download = () => userEvent.click(screen.getByRole('button', { name: 'Descargar PDF' }))
const backup = () => screen.queryByRole('button', { name: 'Guardar una copia de seguridad' })
const asked = () => vi.mocked(files.downloadPdf).mock.lastCall![1]

it('de salida es para mí y lleva todo', async () => {
  expect(option(/Guardar para mí/)).toBeChecked()
  expect(include()).toBeChecked()
  await download()
  expect(asked()).toEqual({ data: project, editable: true })
  await userEvent.click(backup()!)
  expect(files.downloadBackup).toHaveBeenCalledWith(project)
})

it('para una empresa no lleva datos ni ofrece copia', async () => {
  await userEvent.click(option(/Enviar a una empresa/))
  expect(include()).not.toBeChecked()
  expect(backup()).not.toBeInTheDocument()
  await download()
  expect(asked()).toEqual({ data: null, editable: false })
})

it('para una empresa con datos solo viaja lo visible', async () => {
  await userEvent.click(option(/Enviar a una empresa/))
  await userEvent.click(include())
  await download()
  expect(asked()).toEqual({ data: onlyVisible(project), editable: false })
})

it('para mí sin datos avisa de que no se podrá abrir', async () => {
  await userEvent.click(include())
  expect(screen.getByText('Este PDF no se podrá volver a abrir aquí.')).toBeInTheDocument()
  await download()
  expect(asked()).toEqual({ data: null, editable: false })
})

it('al cambiar de opción vuelve el valor de esa opción', async () => {
  await userEvent.click(include())
  await userEvent.click(option(/Enviar a una empresa/))
  await userEvent.click(option(/Guardar para mí/))
  expect(include()).toBeChecked()
})

it('el PDF con todo se llama distinto para no mandarlo sin querer', () => {
  expect(files.fileName(project)).toBe('CV - Júlia Soler.pdf')
  expect(files.fileName(project, ' (editable).pdf')).toBe('CV - Júlia Soler (editable).pdf')
})

it('solo la hoja compacta ofrece Word, con lo mismo que el PDF', async () => {
  const word = () => screen.queryByRole('button', { name: 'Descargar en Word' })
  expect(word()).not.toBeInTheDocument()
  cleanup()
  const compact = { ...project, template: 'word' as const }
  render(<Download project={compact} update={() => {}} next={() => {}} />)
  await userEvent.click(option(/Enviar a una empresa/))
  await userEvent.click(include())
  await userEvent.click(word()!)
  expect(files.downloadDocx).toHaveBeenCalledWith(compact, {
    data: onlyVisible(compact),
    editable: false,
  })
})
