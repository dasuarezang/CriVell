import { cvText } from '../i18n/cv'
import type { Block, Project, Section } from '../model/schema'
import { PT_TO_MM, sanitize, type FontName, type Measure } from './measure'
import { jpegSize } from './photo'
import { themeFor, type Theme } from './themes'
import { outline, type Item, type Line } from './types'
import { wrap } from './wrap'

const INDENT = 4
const GAP = 2
const CHIP_PAD = 1.5
/** Los logotipos caben en un cuadrado de este lado, en milímetros. */
const LOGO = 9
const LOGO_AIR = 2.5
const MARK = '#ffe45c'
const TRAIL = '#d9e4f2'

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

type Role = 'regular' | 'bold' | 'italic' | 'name' | 'title'

type Style = { font?: Role; size?: number; color?: string; indent?: number; url?: string }

/** Escribe filas dentro de un ancho, con la letra y los colores de la plantilla. */
function writer(full: number, measure: Measure, theme: Theme, assets: Project['assets'] = {}) {
  let width = full
  const lines: Line[] = []
  const BODY = theme.size.body
  const faces: Record<Role, FontName> = {
    regular: theme.body,
    bold: theme.bold,
    italic: theme.italic,
    name: theme.nameFont,
    title: theme.titleFont,
  }
  const height = (size: number) => size * PT_TO_MM * 1.25
  const baseline = (size: number) => size * PT_TO_MM * 0.95
  const clean = (text: string, role: Role) =>
    text
      .split('\n')
      .map((p) => sanitize(p, faces[role]).text.trim())
      .join('\n')
      .trim()
  const wide = (text: string, role: Role, size: number) => measure(text, faces[role], size)
  const item = (text: string, x: number, role: Role, size: number, color: string) => ({
    kind: 'text' as const,
    x,
    y: baseline(size),
    text,
    font: faces[role],
    size,
    color,
  })
  const row = (size: number, items: Item[]) => lines.push({ height: height(size), items })
  const split = (text: string, max: number, role: Role, size: number) =>
    wrap(text, max, faces[role], size, measure)

  function text(value: string, style: Style = {}) {
    const { font = 'regular', size = BODY, color = theme.ink, indent = 0, url } = style
    const body = clean(value, font)
    if (!body) return
    for (const line of split(body, width - indent, font, size)) {
      const items: Item[] = [item(line, indent, font, size, color)]
      if (url && line)
        items.push({
          kind: 'link',
          x: indent,
          y: 0,
          w: wide(line, font, size),
          h: height(size),
          url: href(url),
        })
      row(size, items)
    }
  }

  /** Texto a la izquierda y fecha a la derecha; debajo si no caben juntos. */
  function dated(value: string, date: string, style: Style = {}) {
    const { font = 'bold', size = BODY, color = theme.ink } = style
    const left = clean(value, font)
    const right = clean(date, 'regular')
    if (!left) return text(right, { color: theme.date })
    if (!right) return text(left, { font, size, color })
    const rightWidth = wide(right, 'regular', BODY)
    if (wide(left, font, size) + 4 + rightWidth <= width)
      return void row(size, [
        item(left, 0, font, size, color),
        item(right, width - rightWidth, 'regular', BODY, theme.date),
      ])
    text(left, { font, size, color })
    text(right, { color: theme.date })
  }

  function bullets(values: string[]) {
    const mark = (): Item =>
      theme.bullet === 'dot'
        ? item('•', 1, 'regular', BODY, theme.ink)
        : {
            kind: 'rect',
            x: 1,
            y: baseline(BODY) - BODY * PT_TO_MM * 0.45,
            w: 1.2,
            h: 1.2,
            color: theme.accent,
          }
    for (const value of values) {
      const body = clean(value, 'regular')
      if (!body) continue
      split(body, width - INDENT, 'regular', BODY).forEach((line, i) => {
        const items: Item[] = [item(line, INDENT, 'regular', BODY, theme.ink)]
        if (i === 0) items.unshift(mark())
        row(BODY, items)
      })
    }
  }

  /** «Nombre: valor», con las líneas siguientes alineadas bajo el valor. */
  function labelled(label: string, value: string) {
    const name = clean(label, 'bold')
    const rest = clean(value, 'regular')
    if (!name || !rest) return text(name || rest, { font: name ? 'bold' : 'regular' })
    const column = theme.labelColumn && wide(name, 'bold', BODY) + 2 <= theme.labelColumn
    const shown = column ? name : `${name}:`
    const indent = column ? theme.labelColumn : wide(`${name}: `, 'bold', BODY)
    if (indent > width / 2) {
      text(name, { font: 'bold' })
      return text(rest, { indent: INDENT })
    }
    split(rest, width - indent, 'regular', BODY).forEach((line, i) => {
      const items: Item[] = [item(line, indent, 'regular', BODY, theme.ink)]
      if (i === 0) items.unshift(item(shown, 0, 'bold', BODY, theme.ink))
      row(BODY, items)
    })
  }

  /** Palabras en casillas, tantas por fila como quepan. */
  function chips(values: string[]) {
    const style = theme.chips!
    const size = Math.max(8, BODY - 0.5)
    const box = height(size) + 0.6
    let items: Item[] = []
    let x = 0
    const flush = () => {
      if (items.length) lines.push({ height: box + 1.2, items })
      items = []
      x = 0
    }
    for (const value of values) {
      const body = clean(value, 'regular')
      if (!body) continue
      const w = wide(body, 'regular', size) + 2 * CHIP_PAD
      if (w > width) {
        flush()
        text(body)
        continue
      }
      if (x + w > width) flush()
      if (style.fill) items.push({ kind: 'rect', x, y: 0, w, h: box, color: style.fill })
      if (style.line) items.push(...outline(x, 0, w, box, style.line))
      items.push({
        ...item(body, x + CHIP_PAD, 'regular', size, style.text),
        y: baseline(size) + 0.3,
      })
      x += w + 1.5
    }
    flush()
  }

  const extent = (i: Item): [number, number] => {
    if (i.kind === 'line') return [i.x1, i.x2]
    if (i.kind === 'text') return [i.x, i.x + measure(i.text, i.font, i.size)]
    if (i.kind === 'circle') return [i.x - i.r, i.x + i.r]
    // los trazados solo salen en piezas sueltas, nunca en un bloque
    return [i.x, 'w' in i ? i.x + i.w : i.x]
  }

  /** Centra cada fila escrita desde `from`. */
  function center(from: number) {
    for (const line of lines.slice(from)) {
      if (!line.items.length) continue
      const edges = line.items.map(extent)
      const left = Math.min(...edges.map((e) => e[0]))
      const shift = (width - (Math.max(...edges.map((e) => e[1])) - left)) / 2 - left
      line.items = line.items.map((i) =>
        i.kind === 'line' ? { ...i, x1: i.x1 + shift, x2: i.x2 + shift } : { ...i, x: i.x + shift },
      )
    }
  }

  const rule = (color: string) =>
    lines.push({
      height: GAP,
      items: [{ kind: 'line', x1: 0, y1: 0.5, x2: width, y2: 0.5, color }],
    })

  function title(value: string, { titleAlign, accent }: Look) {
    const before = lines.length
    const color = accent ?? theme.accent
    const size = theme.size.title
    const centred = titleAlign === 'center'
    const style = theme.title
    text(value, {
      font: 'title',
      size,
      color: style === 'bar' ? (accent ?? theme.ink) : color,
    })
    if (lines.length === before) return
    const written = lines.slice(before)

    if (style === 'mark')
      for (const line of written) {
        const [words] = line.items
        if (words?.kind !== 'text') continue
        const w = Math.min(width, measure(words.text, words.font, words.size) + 2)
        const mark: Item = {
          kind: 'rect',
          x: 0,
          y: line.height * 0.52,
          w,
          h: line.height * 0.32,
          color: MARK,
        }
        const inside = w < width ? 1 : 0
        line.items = [mark, { ...words, x: words.x + inside }]
      }
    if (style === 'bar')
      lines.push({
        height: GAP + 0.6,
        items: [{ kind: 'rect', x: 0, y: 0.5, w: 10, h: 0.9, color }],
      })

    const [first] = written
    const words = first?.items.find((i) => i.kind === 'text')
    const end = words ? extent(words)[1] + 3 : width
    // la raya detrás del título solo cabe si es corto y va a la izquierda
    const trails = style === 'trail' && !centred && written.length === 1 && end < width - 3

    if (centred) center(before)
    if (trails) {
      const y = first!.height * 0.55
      first!.items.push({ kind: 'line', x1: end, y1: y, x2: width, y2: y, color: TRAIL })
      lines.push({ height: GAP / 2, items: [] })
    } else if (style === 'rule' || style === 'trail') rule(style === 'rule' ? color : TRAIL)
    else if (style === 'mark') lines.push({ height: GAP / 2, items: [] })
  }

  const gap = () => void lines.push({ height: GAP, items: [] })

  /** Escribe lo que venga dejando sitio a la izquierda para el logotipo de la entrada. */
  function logo(assetId: string | null, write: () => void) {
    const asset = theme.logos && assetId ? assets[assetId] : undefined
    const size = asset && jpegSize(asset.data)
    if (!assetId || !size) return write()
    const scale = LOGO / Math.max(size.width, size.height)
    const [w, h] = [size.width * scale, size.height * scale]
    const room = LOGO + LOGO_AIR
    const from = lines.length
    width -= room
    write()
    width += room
    const written = lines.slice(from)
    const first = written[0]
    if (!first) return
    for (const line of written)
      line.items = line.items.map((i) =>
        i.kind === 'line' ? { ...i, x1: i.x1 + room, x2: i.x2 + room } : { ...i, x: i.x + room },
      )
    first.items.push({ kind: 'image', x: 0, y: 0.5, w, h, assetId })
    // la fila de abajo no puede subirse encima del logotipo
    const tall = written.reduce((sum, line) => sum + line.height, 0)
    if (tall < h + 1) lines.push({ height: h + 1 - tall, items: [] })
  }

  return { lines, theme, text, dated, bullets, labelled, chips, title, center, gap, logo }
}

type Writer = ReturnType<typeof writer>

/** Lo que el contenido necesita de quien lo escribe: la hoja, o el Word y el .tex. */
export type ContentWriter = Pick<
  Writer,
  'theme' | 'text' | 'dated' | 'bullets' | 'labelled' | 'chips' | 'gap'
> & { lines: unknown[]; logo?: Writer['logo'] }

function position(w: ContentWriter, e: Position, language: Language) {
  w.text(present([e.organization, e.location]).join(', '), { font: 'bold' })
  for (const role of e.roles) {
    w.dated(role.title, formatPeriod(role.period, language), { font: 'italic' })
    w.bullets(role.bullets)
  }
  if (e.quote?.text.trim()) {
    const style = { color: w.theme.soft, indent: INDENT }
    w.text(`“${e.quote.text.trim()}”`, { ...style, font: 'italic' })
    w.text(present([e.quote.author, e.quote.role]).join(', '), style)
  }
}

function writeEntry(w: ContentWriter, section: Section, id: string, language: Language) {
  const find = <T extends { id: string }>(entries: T[]) => entries.find((e) => e.id === id)
  switch (section.kind) {
    case 'summary':
      return
    case 'experience':
    case 'volunteering': {
      const e = find(section.entries)
      if (!e) return
      if (w.logo) w.logo(e.logo, () => position(w, e, language))
      else position(w, e, language)
      return
    }
    case 'education': {
      const e = find(section.entries)
      if (!e) return
      const write = () => {
        w.dated(e.degree, formatPeriod(e.period, language))
        w.text(e.school)
        w.text(e.details)
        w.bullets(e.highlights)
      }
      if (w.logo) w.logo(e.logo, write)
      else write()
      return
    }
    case 'projects': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.title, formatPeriod(e.period, language))
      if (w.theme.chips) w.chips(e.tags)
      else w.text(present(e.tags).join(', '), { color: w.theme.soft })
      w.bullets(e.bullets)
      w.text(e.link, { color: w.theme.soft, url: e.link.trim() })
      return
    }
    case 'skills': {
      const e = find(section.entries)
      if (!e) return
      if (!w.theme.chips) return w.labelled(e.name, present(e.items).join(', '))
      w.text(e.name, { font: 'bold' })
      w.chips(e.items)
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
      const write = () => {
        w.dated(e.title, formatDate(e.date, language))
        w.text(e.issuer)
      }
      if (w.logo) w.logo(e.logo, write)
      else write()
      return
    }
    case 'publications': {
      const e = find(section.entries)
      if (!e) return
      w.dated(e.title, formatDate(e.date, language))
      w.text(e.venue, { font: 'italic' })
      w.text(e.link, { color: w.theme.soft, url: e.link.trim() })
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
  theme: Theme,
  look: Look,
): Line[] {
  const w = writer(width, measure, theme)
  const colors = theme.header
  const { name, headline, contact } = theme.size
  // sobre la franja, el color elegido es el de la franja
  const nameColor = colors.band ? colors.name : (look.accent ?? colors.name)
  const hand = theme.nameFont === 'hand'
  w.text(header.name, { font: 'name', size: name, color: nameColor })
  w.text(header.headline, {
    font: hand ? 'name' : 'regular',
    size: headline,
    color: colors.headline,
  })
  const style = { size: contact, color: colors.contact }
  const data = present([header.location, header.email, header.phone])
  if (colors.stacked) for (const value of data) w.text(value, style)
  else w.text(data.join(colors.separator), style)
  for (const link of header.links) {
    const url = link.url.trim()
    w.text(present([link.label.trim(), url]).join(': '), { ...style, url: url || undefined })
  }
  if (look.titleAlign === 'center') w.center(0)
  return w.lines
}

/** El contenido de un apartado, o de una entrada sacada aparte. */
export function writeBody(
  w: ContentWriter,
  project: Project,
  section: Section,
  entryId: string | null,
) {
  if (section.kind === 'summary') return void w.text(section.text)
  const apart = new Set(
    project.layout.blocks.filter((b) => b.sectionId === section.id).map((b) => b.entryId),
  )
  const ids = entryId ? [entryId] : section.entries.map((e) => e.id).filter((id) => !apart.has(id))
  for (const id of ids) {
    const before = w.lines.length
    // las listas de una línea por entrada van seguidas
    if (before && section.kind !== 'skills' && section.kind !== 'languages') w.gap()
    const mark = w.lines.length
    writeEntry(w, section, id, project.cvLanguage)
    if (w.lines.length === mark) w.lines.length = before
  }
}

export const sectionTitle = (project: Project, section: Section) =>
  section.title.trim() ||
  (section.kind === 'custom' ? '' : cvText[project.cvLanguage].titles[section.kind])

/** Filas de un bloque; `[]` si no tiene nada que enseñar. */
export function blockLines(
  project: Project,
  sectionId: string,
  entryId: string | null,
  width: number,
  measure: Measure,
  look: Look = PLAIN,
): Line[] {
  const theme = themeFor(project)
  if (sectionId === 'header') return headerLines(project.header, width, measure, theme, look)
  const section = project.sections.find((s) => s.id === sectionId)
  if (!section) return []

  const body = writer(width, measure, theme, project.assets)
  writeBody(body, project, section, entryId)
  if (body.lines.length === 0 || entryId) return body.lines

  const top = writer(width, measure, theme)
  top.title(sectionTitle(project, section), look)
  return [...top.lines, ...body.lines]
}
