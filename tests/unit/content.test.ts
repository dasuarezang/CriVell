import { createProject } from '../../src/model/create'
import { blockLines, formatPeriod } from '../../src/render/content'
import { measure } from '../../src/render/measure'
import type { Item, Line } from '../../src/render/types'
import { sampleProject } from './sample'

type TextItem = Extract<Item, { kind: 'text' }>
const texts = (lines: Line[]) =>
  lines.flatMap((l) => l.items).filter((i): i is TextItem => i.kind === 'text')
const joined = (lines: Line[]) =>
  texts(lines)
    .map((t) => t.text)
    .join(' ')
const of = (id: string, width = 180, project = sampleProject()) =>
  blockLines(project, id, null, width, measure)

it.each([
  [
    'header',
    [
      'Júlia Soler',
      'Ingeniera de telecomunicación',
      'Barcelona',
      'julia@ejemplo.com',
      '600 000 000',
      'Portafolio',
      'ejemplo.com/julia',
    ],
  ],
  ['summary', ['Perfil', 'Busco prácticas de redes']],
  [
    'experience',
    [
      'Experiencia',
      'Redes Ficticias',
      'Girona',
      'Técnica de redes',
      'feb. 2024 – actualidad',
      'Documenté los equipos',
      'Becaria',
      '2022 – 2023',
      'Cableé armarios',
      'Resolutiva y clara',
      'Persona Inventada',
      'Jefa de equipo',
    ],
  ],
  ['volunteering', ['Voluntariado', 'Club de radio', 'Reus', 'Tesorero', 'Llevé las cuentas']],
  [
    'education',
    [
      'Educación',
      'Grado en Telecomunicación',
      'Universidad Inventada',
      'Mención en sistemas',
      'Matrícula en Señales',
    ],
  ],
  [
    'projects',
    ['Proyectos', 'Filtro FIR', 'MATLAB, VHDL', 'Diseñé el filtro', 'ejemplo.com/filtro'],
  ],
  ['skills', ['Habilidades', 'Programación', 'Python, C']],
  ['languages', ['Idiomas', 'Inglés', 'Avanzado']],
  ['certifications', ['Certificaciones', 'Certificado de redes', 'Academia Falsa', '2025']],
  ['publications', ['Publicaciones', 'Antenas pequeñas', 'Revista Falsa', 'a.example']],
  ['awards', ['Premios', 'Primer premio', 'Feria', '2024', 'Al prototipo']],
])('%s muestra todos sus campos', (id, expected) => {
  const text = joined(of(id))
  for (const value of expected) expect(text).toContain(value)
})

it('un apartado propio muestra su título y su texto', () => {
  const p = sampleProject()
  p.sections.push({
    id: 'custom-1',
    kind: 'custom',
    visible: true,
    title: 'Otros datos',
    entries: [{ id: 'x1', title: 'Carnet', body: 'De conducir B' }],
  })
  const text = joined(of('custom-1', 180, p))
  for (const value of ['Otros datos', 'Carnet', 'De conducir B']) expect(text).toContain(value)
})

it('ningún texto se sale del ancho, ni siquiera en un bloque estrecho', () => {
  const p = sampleProject()
  p.header.email = `${'larguísimo'.repeat(12)}@ejemplo.com`
  for (const width of [180, 42])
    for (const id of ['header', ...p.sections.map((s) => s.id)])
      for (const t of texts(of(id, width, p)))
        expect(t.x + measure(t.text, t.font, t.size)).toBeLessThanOrEqual(width + 0.01)
})

it('la fecha va a la derecha si cabe y debajo si no', () => {
  const rows = (width: number) => {
    const lines = of('education', width)
    const row = (part: string) => lines.findIndex((l) => joined([l]).includes(part))
    return { title: row('Grado'), date: row('actualidad') }
  }
  expect(rows(180).date).toBe(rows(180).title)
  expect(rows(60).date).toBeGreaterThan(rows(60).title)
})

it('los títulos salen en el idioma del CV y el propio manda', () => {
  const p = sampleProject()
  p.cvLanguage = 'en'
  expect(joined(of('experience', 180, p))).toContain('Experience')
  expect(joined(of('education', 180, p))).toContain('Education')
  expect(joined(of('skills', 180, p))).toContain('Skills')
  p.sections.find((s) => s.id === 'skills')!.title = 'Stack'
  expect(joined(of('skills', 180, p))).toMatch(/^Stack /)
})

it('sin contenido no hay nada, ni el título', () => {
  const p = createProject('es')
  for (const id of ['header', ...p.sections.map((s) => s.id)]) expect(of(id, 180, p)).toEqual([])
})

it('un enlace lleva su dirección completa', () => {
  const links = of('header')
    .flatMap((l) => l.items)
    .filter((i) => i.kind === 'link')
  expect(links.map((l) => l.url)).toEqual(['https://ejemplo.com/julia'])
})

it('una entrada con bloque propio no se repite en su apartado', () => {
  const p = sampleProject()
  p.layout.blocks = [
    {
      id: 'experience:e1',
      sectionId: 'experience',
      entryId: 'e1',
      page: 0,
      col: 0,
      span: 6,
      y: 20,
      style: { frame: false, titleAlign: 'left', accent: null },
    },
  ]
  expect(of('experience', 180, p)).toEqual([])
  expect(joined(blockLines(p, 'experience', 'e1', 90, measure))).toContain('Redes Ficticias')
})

it('escribe las fechas en el idioma del CV', () => {
  expect(formatPeriod({ start: '2024-02', end: 'present', text: '' }, 'ca')).toBe(
    'febr. 2024 – actualitat',
  )
  expect(formatPeriod({ start: '2023', end: '2025', text: 'veranos' }, 'es')).toBe('veranos')
  expect(formatPeriod({ start: '2023', end: '2023', text: '' }, 'es')).toBe('2023')
  expect(formatPeriod({ start: '', end: '', text: '' }, 'en')).toBe('')
})

it('habilidades e idiomas van seguidos, sin aire entre líneas', () => {
  const p = sampleProject()
  const skills = p.sections.find((s) => s.id === 'skills')!
  if (skills.kind === 'skills') skills.entries.push({ id: 's2', name: 'Redes', items: ['VLAN'] })
  const lines = of('skills', 180, p)
  expect(lines.slice(-2).every((l) => texts([l]).length > 0)).toBe(true)
})

it('las etiquetas de un proyecto van en letra recta', () => {
  expect(texts(of('projects')).find((t) => t.text === 'MATLAB, VHDL')!.font).toBe('regular')
})
