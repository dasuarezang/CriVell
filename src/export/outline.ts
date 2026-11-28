import type { Project } from '../model/schema'
import { sectionTitle, writeBody, type ContentWriter } from '../render/content'
import { layoutSheet } from '../render/layout'
import { measure } from '../render/measure'
import { themeFor } from '../render/themes'

export type Row =
  | { kind: 'name' | 'headline' | 'bullet'; text: string }
  | {
      kind: 'text'
      text: string
      font: 'regular' | 'bold' | 'italic'
      soft?: boolean
      indent?: boolean
      url?: string
    }
  | { kind: 'dated'; text: string; date: string; font: 'bold' | 'italic' }
  | { kind: 'labelled'; label: string; value: string }
  | { kind: 'gap' }

export type Part = {
  id: string
  sectionId: string
  title: string
  accent: string | null
  centred: boolean
  rows: Row[]
}

/** Fuera los caracteres de control: ni XML ni LaTeX los admiten. */
export const clean = (value: string) =>
  value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\ufffe\uffff]/g, '')
    .trim()

const href = (url: string) => (/^(https?:\/\/|mailto:)/i.test(url) ? url : `https://${url}`)

/** La dirección con lo que no puede ir tal cual (espacios, llaves, acentos) ya codificado. */
export const encodeUrl = (url: string) =>
  url.replace(/[^\x21-\x7e]|[\\{}^"<>`|]/gu, (c) => encodeURIComponent(c))

function recorder(project: Project) {
  const rows: Row[] = []
  // sin casillas: en Word y .tex las etiquetas van en una línea
  const theme = { ...themeFor(project), chips: null }
  const writer: ContentWriter = {
    theme,
    lines: rows,
    text(value, style = {}) {
      const font = style.font === 'bold' || style.font === 'italic' ? style.font : 'regular'
      const url = style.url ? href(style.url) : undefined
      for (const text of clean(value).split('\n'))
        if (text.trim())
          rows.push({
            kind: 'text',
            text: text.trim(),
            font,
            soft: style.color === theme.soft,
            indent: !!style.indent,
            url,
          })
    },
    dated(value, date, style = {}) {
      const font = style.font === 'italic' ? 'italic' : 'bold'
      const [text, when] = [clean(value), clean(date)]
      if (text || when) rows.push({ kind: 'dated', text, date: when, font })
    },
    bullets(values) {
      for (const value of values) {
        const text = clean(value)
        if (text) rows.push({ kind: 'bullet', text })
      }
    },
    labelled(label, value) {
      const [name, rest] = [clean(label), clean(value)]
      if (name && rest) rows.push({ kind: 'labelled', label: name, value: rest })
      else writer.text(name || rest, { font: name ? 'bold' : 'regular' })
    },
    chips(values) {
      writer.text(values.filter((v) => v.trim()).join(', '))
    },
    gap() {
      rows.push({ kind: 'gap' })
    },
  }
  return { writer, rows }
}

function headerRows(project: Project): Row[] {
  const { header } = project
  const rows: Row[] = []
  const contact = (text: string, url?: string) =>
    rows.push({ kind: 'text', text, font: 'regular', soft: true, url })
  if (clean(header.name)) rows.push({ kind: 'name', text: clean(header.name) })
  if (clean(header.headline)) rows.push({ kind: 'headline', text: clean(header.headline) })
  const data = [header.location, header.email, header.phone].map(clean).filter(Boolean)
  if (data.length) contact(data.join(themeFor(project).header.separator || ' · '))
  for (const link of header.links) {
    const url = clean(link.url)
    const text = [clean(link.label), url].filter(Boolean).join(': ')
    if (text) contact(text, url ? href(url) : undefined)
  }
  return rows
}

/**
 * Lo mismo que dibuja la hoja, en su orden de lectura, pero como texto con papeles: de aquí salen
 * el Word y el .tex.
 */
export function outlineOf(project: Project): Part[] {
  const blocks = layoutSheet(project, measure).pages.flat()
  const seen = new Set<string>()
  return blocks.flatMap((block) => {
    // un bloque partido entre dos hojas es uno solo
    if (seen.has(block.id)) return []
    seen.add(block.id)
    const own = project.layout.blocks.find((b) => b.id === block.id)
    const look = {
      id: block.id,
      sectionId: block.sectionId,
      accent: own?.style.accent ?? null,
      centred: own?.style.titleAlign === 'center',
    }
    if (block.sectionId === 'header') return [{ ...look, title: '', rows: headerRows(project) }]
    const section = project.sections.find((s) => s.id === block.sectionId)!
    const { writer, rows } = recorder(project)
    writeBody(writer, project, section, block.entryId)
    if (!rows.length) return []
    const title = block.entryId ? '' : clean(sectionTitle(project, section))
    return [{ ...look, title, rows }]
  })
}
