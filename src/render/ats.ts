import { cvText } from '../i18n/cv'
import type { Block, Project, Section } from '../model/schema'
import { PT_TO_MM, sanitize, type FontName, type Measure } from './measure'
import type { Item, Line } from './types'
import { wrap } from './wrap'

const BODY = 10
const NAME = 20
const TITLE = 12
const INK = '#1a1a1a'
const SOFT = '#444444'
const INDENT = 4
const GAP = 2

type Language = Project['cvLanguage']
type Period = { start: string; end: string; text: string }
type Position = Extract<Section, { kind: 'experience' }>['entries'][number]

function formatDate(date: string, language: Language): string {
  const [year = '', month] = date.split('-')
  return month ? `${cvText[language].months.split(' ')[Number(month) - 1]} ${year}` : year
}

export function formatPeriod({ start, end, text }: Period, language: Language): string {
  if (text.trim()) return text.trim()
  const from = formatDate(start, language)
  const to = end === 'present' ? cvText[language].present : formatDate(end, language)
  return [...new Set([from, to].filter(Boolean))].join(' – ')
}

const href = (url: string) => (/^(https?:\/\/|mailto:)/i.test(url) ? url : `https://${url}`)

const present = (values: string[]) => values.filter((v) => v.trim())

type Look = Pick<Block['style'], 'titleAlign' | 'accent'>
const PLAIN: Look = { titleAlign: 'left', accent: null }

type Style = { font?: FontName; size?: number; color?: string; indent?: number; url?: string }

/** Escribe filas dentro de un ancho. */
function writer(width: number, measure: Measure) {
  const lines: Line[] = []
  const height = (size: number) => size * PT_TO_MM * 1.25
  const clean = (text: string, font: FontName) =>
    text
      .split('\n')
      .map((p) => sanitize(p, font).text.trim())
      .join('\n')
      .trim()
  const item = (text: string, x: number, font: FontName, size: number, color: string): Item => ({
    kind: 'text',
    x,
    y: size * PT_TO_MM * 0.95,
    text,
    font,
    size,
    color,
  })
  const row = (size: number, items: Item[]) => lines.push({ height: height(size), items })

  function text(value: string, style: Style = {}) {
    const { font = 'regular', size = BODY, color = INK, indent = 0, url } = style
    const body = clean(value, font)
    if (!body) return
    for (const line of wrap(body, width - indent, font, size, measure)) {
      const items = [item(line, indent, font, size, color)]
      if (url && line)
        items.push({
          kind: 'link',
          x: indent,
          y: 0,
          w: measure(line, font, size),
          h: height(size),
          url: href(url),
        })
      row(size, items)
    }
  }

  /** Texto a la izquierda y fecha a la derecha; debajo si no caben juntos. */
  function dated(value: string, date: string, style: Style = {}) {
    const { font = 'bold', size = BODY, color = INK } = style
    const left = clean(value, font)
    const right = clean(date, 'regular')
    if (!left) return text(right, { color: SOFT })
    if (!right) return text(left, { font, size, color })
    const rightWidth = measure(right, 'regular', BODY)
    if (measure(left, font, size) + 4 + rightWidth <= width)
      return void row(size, [
        item(left, 0, font, size, color),
        item(right, width - rightWidth, 'regular', size, SOFT),
      ])
    text(left, { font, size, color })
    text(right, { color: SOFT })
  }

  function bullets(values: string[]) {
    for (const value of values) {
      const body = clean(value, 'regular')
      if (!body) continue
      wrap(body, width - INDENT, 'regular', BODY, measure).forEach((line, i) => {
        const items = [item(line, INDENT, 'regular', BODY, INK)]
        if (i === 0) items.unshift(item('•', 1, 'regular', BODY, INK))
        row(BODY, items)
      })
    }
  }

  /** «Nombre: valor», con las líneas siguientes alineadas bajo el valor. */
  function labelled(label: string, value: string) {
    const name = clean(label, 'bold')
    const rest = clean(value, 'regular')
    if (!name || !rest) return text(name || rest, { font: name ? 'bold' : 'regular' })
    const prefix = `${name}: `
    const indent = measure(prefix, 'bold', BODY)
    if (indent > width / 2) {
      text(name, { font: 'bold' })
      return text(rest, { indent: INDENT })
    }
    wrap(rest, width - indent, 'regular', BODY, measure).forEach((line, i) => {
      const items = [item(line, indent, 'regular', BODY, INK)]
      if (i === 0) items.unshift(item(`${name}:`, 0, 'bold', BODY, INK))
      row(BODY, items)
    })
  }

  /** Centra cada fila escrita desde `from`. */
  function center(from: number) {
    for (const line of lines.slice(from)) {
      const words = line.items.find((i) => i.kind === 'text')
      if (!words) continue
      const shift = (width - measure(words.text, words.font, words.size)) / 2
      line.items = line.items.map((i) => (i.kind === 'line' ? i : { ...i, x: i.x + shift }))
    }
  }

  function title(value: string, { titleAlign, accent }: Look) {
    const before = lines.length
    const color = accent ?? INK
    text(value, { font: 'bold', size: TITLE, color })
    if (lines.length === before) return
    if (titleAlign === 'center') center(before)
    lines.push({
      height: GAP,
      items: [{ kind: 'line', x1: 0, y1: 0.5, x2: width, y2: 0.5, color }],
    })
  }

  const gap = () => void lines.push({ height: GAP, items: [] })

  return { lines, text, dated, bullets, labelled, title, center, gap }
}

type Writer = ReturnType<typeof writer>

function position(w: Writer, e: Position, language: Language) {
  w.text(present([e.organization, e.location]).join(', '), { font: 'bold' })
  for (const role of e.roles) {
    w.dated(role.title, formatPeriod(role.period, language), { font: 'italic' })
    w.bullets(role.bullets)
  }
  if (e.quote?.text.trim()) {
    const style = { color: SOFT, indent: INDENT }
    w.text(`“${e.quote.text.trim()}”`, { ...style, font: 'italic' })
    w.text(present([e.quote.author, e.quote.role]).join(', '), style)
  }
}

function writeEntry(w: Writer, section: Section, id: string, language: Language) {
  const find = <T extends { id: string }>(entries: T[]) => entries.find((e) => e.id === id)
  switch (section.kind) {
    case 'summary':
      return
    case 'experience':
    case 'volunteering': {
      const e = find(section.entries)
      if (e) position(w, e, language)
      return
    }
    case 'education': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.degree, formatPeriod(e.period, language))
      w.text(e.school)
      w.text(e.details)
      w.bullets(e.highlights)
      return
    }
    case 'projects': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.title, formatPeriod(e.period, language))
      w.text(present(e.tags).join(', '), { color: SOFT })
      w.bullets(e.bullets)
      w.text(e.link, { color: SOFT, url: e.link.trim() })
      return
    }
    case 'skills': {
      const e = find(section.entries)
      if (e) w.labelled(e.name, present(e.items).join(', '))
      return
    }
    case 'languages': {
      const e = find(section.entries)
      if (e) w.labelled(e.name, e.level)
      return
    }
    case 'certifications': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.title, formatDate(e.date, language))
      w.text(e.issuer)
      return
    }
    case 'publications': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.title, formatDate(e.date, language))
      w.text(e.venue, { font: 'italic' })
      w.text(e.link, { color: SOFT, url: e.link.trim() })
      return
    }
    case 'awards': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.title, formatDate(e.date, language))
      w.text(e.issuer)
      w.text(e.description)
      return
    }
    case 'custom': {
      const e = find(section.entries)
      if (!e) return
      w.text(e.title, { font: 'bold' })
      w.text(e.body)
    }
  }
}

function headerLines(
  header: Project['header'],
  width: number,
  measure: Measure,
  look: Look,
): Line[] {
  const w = writer(width, measure)
  w.text(header.name, { font: 'bold', size: NAME, color: look.accent ?? INK })
  w.text(header.headline, { size: TITLE })
  w.text(present([header.location, header.email, header.phone]).join(' · '), { color: SOFT })
  for (const link of header.links) {
    const url = link.url.trim()
    w.text(present([link.label.trim(), url]).join(': '), { color: SOFT, url: url || undefined })
  }
  if (look.titleAlign === 'center') w.center(0)
  return w.lines
}

/** Filas de un bloque; `[]` si no tiene nada que enseñar. */
export function blockLines(
  project: Project,
  sectionId: string,
  entryId: string | null,
  width: number,
  measure: Measure,
  look: Look = PLAIN,
): Line[] {
  if (sectionId === 'header') return headerLines(project.header, width, measure, look)
  const section = project.sections.find((s) => s.id === sectionId)
  if (!section) return []
  const language = project.cvLanguage

  const body = writer(width, measure)
  if (section.kind === 'summary') body.text(section.text)
  else {
    const apart = new Set(
      project.layout.blocks.filter((b) => b.sectionId === sectionId).map((b) => b.entryId),
    )
    const ids = entryId
      ? [entryId]
      : section.entries.map((e) => e.id).filter((id) => !apart.has(id))
    for (const id of ids) {
      const before = body.lines.length
      // las listas de una línea por entrada van seguidas
      if (before && section.kind !== 'skills' && section.kind !== 'languages') body.gap()
      const mark = body.lines.length
      writeEntry(body, section, id, language)
      if (body.lines.length === mark) body.lines.length = before
    }
  }
  if (body.lines.length === 0 || entryId) return body.lines

  const top = writer(width, measure)
  top.title(
    section.title.trim() ||
      (section.kind === 'custom' ? '' : cvText[language].titles[section.kind]),
    look,
  )
  return [...top.lines, ...body.lines]
}
