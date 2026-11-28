import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'
import { createProject } from '../../src/model/create'
import { addEntry, setCvLanguage } from '../../src/model/operations'
import { chooseProfile, setPack, soundsTelecom } from '../../src/model/packs'
import { projectSchema, type Project } from '../../src/model/schema'
import generic from '../../src/packs/generic.json'
import telecom from '../../src/packs/telecom.json'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'

const words = z.strictObject({
  es: z.string().min(1),
  ca: z.string().min(1),
  en: z.string().min(1),
})
const advice = z.record(z.string(), z.strictObject({ tip: words, example: words }))
const pack = z.strictObject({
  id: z.enum(['generic', 'telecom']),
  sections: z.array(
    z.strictObject({
      id: z.string().startsWith('pack-'),
      after: z.enum(['education', 'projects']),
      visibleFor: z.array(z.enum(['general', 'student', 'phd', 'industry', 'faculty'])),
      title: words,
    }),
  ),
  advice,
  profiles: z.record(z.string(), advice),
})

const KINDS = [
  'headline',
  'summary',
  'experience',
  'education',
  'projects',
  'skills',
  'languages',
  'certifications',
  'publications',
  'volunteering',
  'awards',
  'custom',
]

const titles = (p: Project) => p.sections.map((s) => s.title).filter(Boolean)
const visible = (p: Project) => p.sections.filter((s) => s.visible).map((s) => s.id)

it('los packs son datos y están completos en los tres idiomas', () => {
  expect(pack.parse(generic).id).toBe('generic')
  const t = pack.parse(telecom)
  expect(Object.keys(pack.parse(generic).advice)).toEqual(expect.arrayContaining(KINDS))
  for (const section of t.sections) expect(t.advice[section.id], section.id).toBeDefined()
  expect(t.sections.map((s) => s.id)).toEqual([
    'pack-thesis',
    'pack-hackathons',
    'pack-erasmus',
    'pack-patents',
  ])
  expect(JSON.stringify(telecom)).not.toMatch(/ETSETB|UPC/)
})

it('el pack de Teleco añade sus apartados, ocultos hasta que hacen falta', () => {
  const p = setPack(createProject('es'), 'telecom')
  expect(projectSchema.safeParse(p).success).toBe(true)
  expect(titles(p)).toEqual(['TFG / TFM', 'Hackatones', 'Erasmus', 'Patentes'])
  expect(visible(p)).not.toEqual(expect.arrayContaining(['pack-thesis']))
  expect(setPack(p, 'telecom')).toBe(p)

  const student = chooseProfile(p, 'student')
  expect(visible(student)).toContain('pack-thesis')
  expect(visible(student)).not.toContain('pack-patents')
  const ids = student.sections.map((s) => s.id)
  expect(ids.indexOf('pack-thesis')).toBe(ids.indexOf('education') + 1)
})

it('al quitar el pack solo se pierde lo que está vacío', () => {
  const p = setPack(createProject('es'), 'telecom')
  const written = addEntry(p, 'pack-erasmus').project
  const back = setPack(written, 'generic')
  expect(titles(back)).toEqual(['Erasmus'])
  expect(projectSchema.safeParse(back).success).toBe(true)
})

it('los títulos del pack siguen al idioma del CV, salvo si se han cambiado', () => {
  let p = setPack(createProject('es'), 'telecom')
  p = {
    ...p,
    sections: p.sections.map((s) => (s.id === 'pack-erasmus' ? { ...s, title: 'Milán' } : s)),
  }
  expect(titles(setCvLanguage(p, 'en'))).toEqual(['Thesis', 'Hackathons', 'Milán', 'Patents'])
})

it('reconoce a quien escribe que es de telecos o electrónica', () => {
  for (const text of ['Teleco', 'ingeniería de telecomunicación', 'Electrónica', 'electronics'])
    expect(soundsTelecom(text), text).toBe(true)
  expect(soundsTelecom('Fotografía de eventos')).toBe(false)
})

async function open(hash: string, project = createProject('es')) {
  window.history.replaceState(null, '', hash)
  await setLang('es')
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  render(<App store={store} />)
  return store
}

it('en la primera pregunta se puede decir que se es de Teleco', async () => {
  const store = await open('/#start')
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Soy de telecomunicaciones o electrónica' }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Estudio un grado o un máster' }))
  expect(store.getState().project.pack).toBe('telecom')
  expect(visible(store.getState().project)).toContain('pack-thesis')
})

it('si lo escribe en «Otra cosa», también', async () => {
  const store = await open('/#start')
  await userEvent.type(screen.getByRole('textbox'), 'Electrónica de potencia{Enter}')
  expect(store.getState().project.pack).toBe('telecom')
})

it('cada apartado tiene un consejo y un ejemplo que no se meten en el CV', async () => {
  const store = await open('/#s-projects', setPack(createProject('es'), 'telecom'))
  const note = screen.getByRole('complementary')
  expect(note).toHaveTextContent('Por ejemplo')
  expect(note).toHaveTextContent('filtro FIR')
  expect(JSON.stringify(store.getState().project)).not.toContain('filtro FIR')
})
