import type { Project } from '../model/schema'
import { columnX, PAGE } from './grid'
import type { FontName } from './measure'
import type { Item } from './types'

export type Template = Project['template']

/** Lo que cambia de una hoja a otra; el contenido y el editor son los mismos. */
export type Theme = {
  body: FontName
  bold: FontName
  italic: FontName
  nameFont: FontName
  titleFont: FontName
  size: { body: number; name: number; headline: number; contact: number; title: number }
  ink: string
  soft: string
  accent: string
  /** Cómo se marca el título de un apartado. */
  title: 'rule' | 'trail' | 'bar' | 'mark'
  date: string
  bullet: 'dot' | 'square'
  /** Habilidades y etiquetas en casillas. */
  chips: { fill: string | null; line: string | null; text: string } | null
  /** Logotipos junto a las entradas: las hojas que leen los filtros no llevan. */
  logos: boolean
  /** Columna fija para el nombre de cada grupo de habilidades, en milímetros. */
  labelColumn: number
  header: {
    /** Franja de color detrás de los datos. */
    band: string | null
    name: string
    headline: string
    contact: string
    /** Un dato por línea, para columnas estrechas. */
    stacked: boolean
    separator: string
  }
  column: (sectionId: string) => { col: number; span: number }
  /** Lo que se pinta en cada hoja por debajo de todo. */
  page: () => Item[]
  photo: { place: 'right' | 'sidebar'; width: number; rotation: number; frame: boolean }
}

const full = () => ({ col: 0, span: 12 })

const CLASSIC: Theme = {
  body: 'regular',
  bold: 'bold',
  italic: 'italic',
  nameFont: 'bold',
  titleFont: 'bold',
  size: { body: 10, name: 20, headline: 12, contact: 10, title: 12 },
  ink: '#1a1a1a',
  soft: '#444444',
  accent: '#1a1a1a',
  title: 'rule',
  date: '#444444',
  bullet: 'dot',
  chips: null,
  labelColumn: 0,
  logos: false,
  header: {
    band: null,
    name: '#1a1a1a',
    headline: '#1a1a1a',
    contact: '#444444',
    stacked: false,
    separator: ' · ',
  },
  column: full,
  page: () => [],
  photo: { place: 'right', width: 30, rotation: 0, frame: false },
}

const COMPACT: Theme = {
  ...CLASSIC,
  body: 'sans',
  bold: 'sansBold',
  italic: 'sansItalic',
  nameFont: 'sansBold',
  titleFont: 'sansBold',
  size: { body: 10.5, name: 26, headline: 13, contact: 10, title: 12.5 },
  ink: '#262626',
  soft: '#555555',
  accent: '#2b4c9b',
  title: 'trail',
  date: '#555555',
  bullet: 'square',
  labelColumn: 32,
  header: {
    band: '#1f2a44',
    name: '#ffffff',
    headline: '#ffe45c',
    contact: '#dbe2f2',
    stacked: false,
    separator: '  |  ',
  },
}

/** Barra lateral de cuatro columnas, una de aire y el resto a la derecha. */
const SIDEBAR = new Set(['header', 'skills', 'languages'])
const SIDEBAR_EDGE = columnX(4) + 4

const MODERN: Theme = {
  ...CLASSIC,
  logos: true,
  body: 'clear',
  bold: 'clearBold',
  italic: 'clearItalic',
  nameFont: 'clearBold',
  titleFont: 'clearBold',
  size: { body: 9.5, name: 21, headline: 11, contact: 9, title: 12 },
  ink: '#1f2430',
  soft: '#4c5567',
  accent: '#2b4c9b',
  title: 'bar',
  date: '#2b4c9b',
  bullet: 'square',
  chips: { fill: '#ffffff', line: '#c9d4ea', text: '#1f2a44' },
  header: {
    band: null,
    name: '#1f2a44',
    headline: '#2b4c9b',
    contact: '#4c5567',
    stacked: true,
    separator: '',
  },
  column: (id) => (SIDEBAR.has(id) ? { col: 0, span: 4 } : { col: 5, span: 7 }),
  page: () => [{ kind: 'rect', x: 0, y: 0, w: SIDEBAR_EDGE, h: PAGE.height, color: '#eef2f8' }],
  photo: { place: 'sidebar', width: 34, rotation: 0, frame: false },
}

/** Hoja de cuaderno: renglones, margen rojo y tres agujeros. */
function notebook(): Item[] {
  const items: Item[] = [
    { kind: 'rect', x: 0, y: 0, w: PAGE.width, h: PAGE.height, color: '#fffdf7' },
  ]
  for (let y = 24; y < PAGE.height - 4; y += 7)
    items.push({ kind: 'line', x1: 0, y1: y, x2: PAGE.width, y2: y, color: '#d9e4f2' })
  items.push({ kind: 'line', x1: 11.5, y1: 0, x2: 11.5, y2: PAGE.height, color: '#e8a0a0' })
  for (const y of [60, 148.5, 237])
    items.push({ kind: 'circle', x: 5.5, y, r: 2.6, color: '#e8dcc0' })
  return items
}

const NOTEBOOK: Theme = {
  ...CLASSIC,
  logos: true,
  body: 'clear',
  bold: 'clearBold',
  italic: 'clearItalic',
  nameFont: 'hand',
  titleFont: 'hand',
  size: { body: 9.5, name: 31, headline: 16, contact: 9.5, title: 17 },
  ink: '#2b2b2b',
  soft: '#555555',
  accent: '#2b4c9b',
  title: 'mark',
  date: '#555555',
  bullet: 'dot',
  chips: { fill: null, line: '#2b4c9b', text: '#2b4c9b' },
  header: {
    band: null,
    name: '#2b4c9b',
    headline: '#2b2b2b',
    contact: '#555555',
    stacked: false,
    separator: ' · ',
  },
  page: notebook,
  photo: { place: 'right', width: 32, rotation: 3, frame: true },
}

/** Folio mecanografiado: una sola letra y la cinta roja para lo que destaca. */
const TYPEWRITER: Theme = {
  ...CLASSIC,
  logos: true,
  body: 'type',
  bold: 'typeBold',
  italic: 'typeItalic',
  nameFont: 'typeBold',
  titleFont: 'typeBold',
  size: { body: 9, name: 20, headline: 11, contact: 9, title: 11.5 },
  ink: '#2a2724',
  soft: '#4f4a44',
  accent: '#9a3324',
  date: '#4f4a44',
  bullet: 'square',
  header: {
    band: null,
    name: '#2a2724',
    headline: '#9a3324',
    contact: '#4f4a44',
    stacked: false,
    separator: ' / ',
  },
  page: () => [{ kind: 'rect', x: 0, y: 0, w: PAGE.width, h: PAGE.height, color: '#fbf7ec' }],
}

/** Recortes de papel pegados por los bordes: nunca por donde va el texto. */
function collage(): Item[] {
  const cut = (x: number, y: number, w: number, h: number, color: string): Item => ({
    kind: 'rect',
    x,
    y,
    w,
    h,
    color,
  })
  return [
    cut(0, 0, PAGE.width, PAGE.height, '#f8f3e9'),
    cut(0, 0, 7, 112, '#9fc0e4'),
    cut(0, 112, 4.5, 74, '#f4a6b8'),
    cut(146, 0, 64, 6, '#ffe45c'),
    cut(PAGE.width - 6, 6, 6, 38, '#f4a6b8'),
    cut(0, PAGE.height - 7, 92, 7, '#ffe45c'),
    cut(PAGE.width - 5, 210, 5, 87, '#9fc0e4'),
  ]
}

const COLLAGE: Theme = {
  ...NOTEBOOK,
  titleFont: 'sansBold',
  size: { body: 9.5, name: 32, headline: 15, contact: 9.5, title: 13 },
  accent: '#9a3324',
  title: 'bar',
  bullet: 'square',
  chips: { fill: '#ffe45c', line: null, text: '#2b2b2b' },
  header: { ...NOTEBOOK.header, name: '#9a3324' },
  page: collage,
  photo: { place: 'right', width: 34, rotation: -4, frame: true },
}

const THEMES: Record<Template, Theme> = {
  ats: CLASSIC,
  word: COMPACT,
  modern: MODERN,
  art: NOTEBOOK,
}

const ART: Record<Project['layout']['artStyle'], Theme> = {
  notebook: NOTEBOOK,
  typewriter: TYPEWRITER,
  collage: COLLAGE,
}

export const themeOf = (template: Template): Theme => THEMES[template]

/** El tema de este CV: la hoja artística tiene además su estilo. */
export const themeFor = (project: Pick<Project, 'template' | 'layout'>): Theme =>
  project.template === 'art' ? ART[project.layout.artStyle] : THEMES[project.template]
