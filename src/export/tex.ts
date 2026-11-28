import type { Project } from '../model/schema'
import { layoutSheet, type PlacedPhoto } from '../render/layout'
import { measure } from '../render/measure'
import { themeFor } from '../render/themes'
import { encodeUrl, outlineOf, type Part, type Row } from './outline'
import { packText } from './payload'
import { TEX_ATTACHMENT } from './tex-names'

export { TEX_ATTACHMENT }
export const TEX_DATA = '% crivell-data: '

const ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  $: '\\$',
  '&': '\\&',
  '#': '\\#',
  '%': '\\%',
  _: '\\_',
  '^': '\\textasciicircum{}',
  '~': '\\textasciitilde{}',
  '<': '\\textless{}',
  '>': '\\textgreater{}',
  '|': '\\textbar{}',
  '"': '\\textquotedbl{}',
  '`': '\\textasciigrave{}',
  '[': '{[}',
  ']': '{]}',
  '\u00a0': '~',
  '–': '--',
  '—': '---',
  '“': '``',
  '”': "''",
  '‘': '`',
  '’': "'",
  '…': '\\dots{}',
  '•': '\\textbullet{}',
  '·': '\\textperiodcentered{}',
  ŀ: 'l\\textperiodcentered{}',
  Ŀ: 'L\\textperiodcentered{}',
  '€': '\\texteuro{}',
  '£': '\\pounds{}',
  '°': '\\textdegree{}',
  µ: '\\textmu{}',
  μ: '\\textmu{}',
  '©': '\\textcopyright{}',
  '®': '\\textregistered{}',
  '½': '\\textonehalf{}',
  '²': '\\textsuperscript{2}',
  '³': '\\textsuperscript{3}',
  '±': '$\\pm$',
  '×': '$\\times$',
  '÷': '$\\div$',
  '≤': '$\\le$',
  '≥': '$\\ge$',
  '≠': '$\\ne$',
  '≈': '$\\approx$',
  '→': '$\\rightarrow$',
  '←': '$\\leftarrow$',
  '↔': '$\\leftrightarrow$',
  '∞': '$\\infty$',
  α: '$\\alpha$',
  β: '$\\beta$',
  γ: '$\\gamma$',
  δ: '$\\delta$',
  λ: '$\\lambda$',
  π: '$\\pi$',
  σ: '$\\sigma$',
  φ: '$\\varphi$',
  ω: '$\\omega$',
  Δ: '$\\Delta$',
  Σ: '$\\Sigma$',
  Φ: '$\\Phi$',
  Ω: '$\\Omega$',
}

/** Lo que pdflatex escribe tal cual: ASCII y las letras latinas de la codificación T1. */
const PLAIN = /^[\x20-\x7e¡¿ªº«»§À-ÖØ-öø-ÿĀ-ĥĨ-ķĹ-ľŁ-ňŊ-ťŨ-ž]$/

export function escapeTex(value: string, missing: Set<string>): string {
  const text = value
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u200b-\u200f\ufeff]/g, '')
    .replace(/\s*[\t\n\v\f\r]\s*/g, ' ')
  const chars = [...text]
  let run = 0
  return chars
    .map((char, i) => {
      // sin espacios LaTeX no parte la línea: en las palabras larguísimas se le da dónde
      run = char === ' ' ? 0 : run + 1
      const cut = run > 30 && run % 15 === 1 ? '\\allowbreak{}' : ''
      return cut + one(char, i)
    })
    .join('')

  function one(char: string, i: number) {
    // dos guiones seguidos se juntarían en una raya
    if (char === '-' && chars[i + 1] === '-') return '-{}'
    // y estas parejas, en un signo distinto del escrito: ¡ ¿ „ ”
    if ((char === '!' || char === '?') && chars[i + 1] === '‘') return `${char}{}`
    if (char === ',' && chars[i + 1] === ',') return ',{}'
    if (char === "'" && (chars[i + 1] === "'" || chars[i + 1] === '’')) return "'{}"
    if (Object.hasOwn(ESCAPES, char)) return ESCAPES[char]
    if (PLAIN.test(char)) return char
    missing.add(char)
    return ''
  }
}

const escapeUrl = (url: string) => encodeUrl(url).replace(/[%#]/g, '\\$&')

const mm = (value: number) => `${Math.round(value * 100) / 100}mm`
const hex = (color: string) => color.slice(1).toUpperCase()

function body(project: Project, missing: Set<string>) {
  const theme = themeFor(project)
  const e = (value: string) => escapeTex(value, missing)
  const soft = (value: string) => `{\\color[HTML]{${hex(theme.soft)}}${value}}`

  const row = (r: Row, header: boolean): string => {
    switch (r.kind) {
      case 'name':
        return `{\\fontsize{${theme.size.name}}{${theme.size.name * 1.2}}\\selectfont\\bfseries ${e(r.text)}\\par}`
      case 'headline':
        return `{\\large ${e(r.text)}\\par}`
      case 'bullet':
        return `  \\item ${e(r.text)}`
      case 'gap':
        return '\\vspace{2mm}'
      case 'dated': {
        const style = r.font === 'bold' ? '\\bfseries ' : '\\itshape '
        const date = r.date ? `\\hfill ${soft(e(r.date))}` : ''
        return `{${style}${e(r.text)}}${date}\\par`
      }
      case 'labelled': {
        const label = e(r.label)
        return `${label ? `\\textbf{${label}:} ` : ''}${e(r.value)}\\par`
      }
      case 'text': {
        let text = e(r.text)
        if (r.font === 'bold') text = `\\textbf{${text}}`
        if (r.font === 'italic') text = `\\textit{${text}}`
        if (r.url) text = `\\href{${escapeUrl(r.url)}}{${text}}`
        if (header || r.soft) text = soft(text)
        return r.indent ? `{\\leftskip=4mm ${text}\\par}` : `${text}\\par`
      }
    }
  }

  const part = ({ title, rows, accent, centred, sectionId }: Part) => {
    const lines: string[] = []
    if (title) {
      const color = accent ? `\\color[HTML]{${hex(accent)}}` : ''
      const align = centred ? '\\centering ' : ''
      lines.push(`\\cvtitle{${align}${color}}{${e(title)}}`)
    }
    // una línea hecha solo de signos que no salen dejaría una viñeta vacía
    const printed = rows.filter((r) => r.kind !== 'bullet' || e(r.text).trim())
    printed.forEach((r, i) => {
      if (r.kind === 'bullet' && printed[i - 1]?.kind !== 'bullet') lines.push('\\begin{itemize}')
      lines.push(row(r, sectionId === 'header'))
      if (r.kind === 'bullet' && printed[i + 1]?.kind !== 'bullet') lines.push('\\end{itemize}')
    })
    return lines.join('\n')
  }

  return { parts: outlineOf(project), part }
}

/** Los signos que se perderían en el .tex. */
export function texMissing(project: Project): string[] {
  const missing = new Set<string>()
  const { parts, part } = body(project, missing)
  parts.forEach(part)
  return [...missing]
}

function picture(photo: PlacedPhoto) {
  const turned = `\\rotatebox[origin=c]{${-photo.rotation}}{\\includegraphics[width=${mm(photo.w)},height=${mm(photo.h)}]{foto.jpg}}`
  const y = `\\dimexpr\\paperheight-${mm(photo.y + photo.h)}\\relax`
  return `\\IfFileExists{foto.jpg}{\\AddToShipoutPictureFG*{\\put(\\LenToUnit{${mm(photo.x)}},\\LenToUnit{${y}}){${turned}}}}{}`
}

export async function buildTex(project: Project, data: Project | null) {
  const missing = new Set<string>()
  const { parts, part } = body(project, missing)
  const { photo } = layoutSheet(project, measure)
  const asset = project.assets[project.layout.photo.assetId ?? '']
  const shown = photo && asset ? photo : null
  // en su sitio de plantilla, los datos le dejan hueco a la derecha
  const home = shown && !project.layout.photo.position
  const written = parts.map((p) => {
    const text = part(p)
    if (p.sectionId !== 'header' || !home) return text
    return `\\begin{minipage}[t]{${mm(180 - shown.w - 4)}}\n${text}\n\\end{minipage}\\rule[-${mm(shown.h - 4)}]{0pt}{${mm(shown.h)}}\\par`
  })
  const base64 = data ? await packText(data) : null
  const chunks = base64?.match(/.{1,76}/g) ?? []

  const tex = [
    '% !TeX program = pdflatex',
    '% Hecho con CriVell',
    ...(base64
      ? [`\\begin{filecontents*}[overwrite]{${TEX_ATTACHMENT}}`, ...chunks, '\\end{filecontents*}']
      : []),
    '\\documentclass[10pt,a4paper]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[T1]{fontenc}',
    '\\usepackage{lmodern,textcomp,xcolor}',
    '\\usepackage[margin=15mm]{geometry}',
    '\\usepackage{enumitem}',
    ...(shown ? ['\\usepackage{graphicx,eso-pic}'] : []),
    '\\usepackage[hidelinks]{hyperref}',
    ...(base64 ? ['\\usepackage{embedfile}', `\\embedfile{${TEX_ATTACHMENT}}`] : []),
    '\\setlist[itemize]{leftmargin=4mm,labelsep=1.5mm,itemsep=0pt,topsep=0pt,parsep=0pt}',
    '\\setlength{\\parindent}{0pt}',
    '\\hyphenpenalty=10000 \\exhyphenpenalty=10000 \\emergencystretch=3em',
    '\\pagestyle{empty}',
    '\\newcommand{\\cvtitle}[2]{\\par\\vspace{3mm}{#1\\large\\bfseries #2\\par\\nointerlineskip\\vspace{1mm}\\hrule}\\vspace{2mm}}',
    '\\begin{document}',
    ...(shown ? [picture(shown)] : []),
    // sin nada escrito, LaTeX no sacaría ninguna página
    written.length ? written.join('\n\n') : '\\mbox{}',
    '\\end{document}',
    ...chunks.map((chunk) => `${TEX_DATA}${chunk}`),
    '',
  ].join('\n')

  return {
    tex,
    photo: shown ? Uint8Array.from(atob(asset!.data), (c) => c.charCodeAt(0)) : null,
    missing: [...missing],
  }
}
