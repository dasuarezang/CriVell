import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'
import { createProject } from '../../src/model/create'
import { addCustomSection } from '../../src/model/operations'
import type { Project, SectionKind } from '../../src/model/schema'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'

beforeEach(() => setLang('es'))

function everything(): Project {
  const p = createProject('es')
  return { ...p, sections: p.sections.map((s) => ({ ...s, visible: true })) }
}

async function openSection(id: string, project = everything()) {
  window.history.replaceState(null, '', `/#s-${id}`)
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  render(<App store={store} />)
  const entries = () => {
    const s = store.getState().project.sections.find((x) => x.id === id)!
    return s.kind === 'summary' ? [] : (s.entries as Record<string, unknown>[])
  }
  return { store, entries }
}

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const type = (name: string, value: string) =>
  userEvent.type(screen.getByRole('textbox', { name }), value)
const sheet = () => screen.getByRole('region', { name: 'Tu hoja' })
const shows = (...values: string[]) => {
  for (const value of values) expect(sheet()).toHaveTextContent(value)
}

const SIMPLE: [SectionKind, [string, string][]][] = [
  [
    'education',
    [
      ['Titulación', 'Grado en Física'],
      ['Centro', 'Universidad Inventada'],
      ['Detalles', 'Mención en óptica'],
      ['Logros 1', 'Beca de excelencia'],
    ],
  ],
  [
    'projects',
    [
      ['Nombre del proyecto', 'Estación meteorológica'],
      ['Herramientas 1', 'Arduino'],
      ['Qué hiciste 1', 'Monté los sensores'],
      ['Enlace', 'ejemplo.com/meteo'],
    ],
  ],
  [
    'skills',
    [
      ['Grupo', 'Programación'],
      ['Habilidades 1', 'Python'],
    ],
  ],
  [
    'languages',
    [
      ['Idioma', 'Francés'],
      ['Nivel', 'B1'],
    ],
  ],
  [
    'certifications',
    [
      ['Certificación', 'Curso de redes'],
      ['Entidad', 'Academia Falsa'],
    ],
  ],
  [
    'publications',
    [
      ['Título', 'Sobre antenas'],
      ['Dónde se publicó', 'Revista Falsa'],
      ['Enlace', 'a.example'],
    ],
  ],
  [
    'awards',
    [
      ['Premio', 'Mejor prototipo'],
      ['Quién lo dio', 'Feria de muestras'],
      ['Detalles', 'Entre veinte equipos'],
    ],
  ],
]

it.each(SIMPLE)('%s: lo que se rellena sale en la hoja', async (kind, fields) => {
  const { entries } = await openSection(kind)
  await click('Añadir')
  for (const [label, value] of fields) await type(label, value)
  shows(...fields.map(([, value]) => value))
  expect(entries()).toHaveLength(1)
})

it.each(['experience', 'volunteering'])('%s: varios cargos y una cita', async (kind) => {
  const { entries } = await openSection(kind)
  await click('Añadir')
  await type('Organización', 'Radio Club')
  await type('Ciudad', 'Reus')
  await type('Cargo', 'Vocal')
  await type('Qué hiciste 1', 'Llevé las actas{Enter}Ordené el almacén')
  await click('Añadir otro cargo')
  await userEvent.type(screen.getAllByRole('textbox', { name: 'Cargo' })[1]!, 'Tesorera')
  await userEvent.click(screen.getByText('Recomendación (opcional)'))
  await type('Qué dijeron', 'Muy resolutiva')
  await type('Quién lo dijo', 'Persona Inventada')
  shows('Radio Club, Reus', 'Vocal', 'Llevé las actas', 'Ordené el almacén', 'Tesorera')
  shows('Muy resolutiva', 'Persona Inventada')
  expect((entries()[0] as { roles: unknown[] }).roles).toHaveLength(2)
  await userEvent.clear(screen.getByRole('textbox', { name: 'Qué dijeron' }))
  await userEvent.clear(screen.getByRole('textbox', { name: 'Quién lo dijo' }))
  expect(entries()[0]).toMatchObject({ quote: null })
})

it('Enter en una lista crea otra línea y la vacía se borra al salir', async () => {
  const { entries } = await openSection('skills')
  await click('Añadir')
  await type('Habilidades 1', 'C{Enter}')
  expect(screen.getByRole('textbox', { name: 'Habilidades 2' })).toHaveFocus()
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('¿Qué sabes usar?')
  await userEvent.tab()
  expect(screen.queryByRole('textbox', { name: 'Habilidades 2' })).not.toBeInTheDocument()
  expect(entries()[0]).toMatchObject({ items: ['C'] })
})

it('Enter en un campo de una entrada baja al siguiente sin cambiar de pregunta', async () => {
  await openSection('languages')
  await click('Añadir')
  await type('Idioma', 'Inglés{Enter}')
  expect(screen.getByRole('textbox', { name: 'Nivel' })).toHaveFocus()
})

it('las fechas admiten año, mes, «hasta ahora» o texto libre', async () => {
  const { entries } = await openSection('projects')
  await click('Añadir')
  await type('Nombre del proyecto', 'Dron')
  const month = screen.getByRole('combobox', { name: 'Mes de inicio' })
  expect(month).toBeDisabled()
  await type('Año de inicio', '2024')
  await userEvent.selectOptions(month, '02')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Hasta ahora' }))
  expect(entries()[0]).toMatchObject({ period: { start: '2024-02', end: 'present' } })
  shows('feb. 2024 – actualidad')
  await type('O escríbelo como quieras', 'Veranos de 2023 a 2025')
  shows('Veranos de 2023 a 2025')
})

it('un año a medias no se guarda ni impide seguir escribiendo', async () => {
  const { entries } = await openSection('certifications')
  await click('Añadir')
  await type('Año', '20')
  expect(screen.getByRole('textbox', { name: 'Año' })).toHaveValue('20')
  expect(entries()[0]).toMatchObject({ date: '' })
  await type('Año', '25')
  expect(entries()[0]).toMatchObject({ date: '2025' })
})

it('las entradas se editan de una en una y quitar se puede deshacer', async () => {
  const { entries } = await openSection('languages')
  await click('Añadir')
  await type('Idioma', 'Inglés')
  await click('Añadir')
  await type('Idioma', 'Alemán')
  expect(screen.getAllByRole('textbox', { name: 'Idioma' })).toHaveLength(1)
  const list = screen.getByRole('list', { name: 'Idiomas' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  expect(within(list).getByRole('button', { name: 'Mover Inglés' })).toBeInTheDocument()
  await click('Quitar Inglés')
  expect(entries()).toHaveLength(1)
  await click('Deshacer')
  expect(entries()).toHaveLength(2)
  await click('Editar Inglés')
  expect(screen.getByRole('textbox', { name: 'Idioma' })).toHaveValue('Inglés')
})

it('un apartado propio tiene título y entradas', async () => {
  const added = addCustomSection(everything())
  await openSection(added.sectionId, added.project)
  await type('Título del apartado', 'Otros datos')
  await click('Añadir')
  await type('Título', 'Carnet')
  await type('Texto', 'De conducir B')
  shows('Otros datos', 'Carnet', 'De conducir B')
})

it('si se deshace el apartado que se está viendo, vuelve a elegir apartados', async () => {
  await openSection('languages')
  window.location.hash = 'sections'
  await userEvent.click(await screen.findByRole('button', { name: 'Añadir un apartado propio' }))
  await click('Deshacer')
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('¿Qué apartados quieres?')
})
