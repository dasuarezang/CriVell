// @vitest-environment node
/**
 * Muestras de .tex para compilarlas de verdad en GitHub. Con TEX_OUT las escribe; con TEX_PDF
 * comprueba que los PDF ya compilados se pueden volver a abrir.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { movePhoto, setBlockStyle } from '../../src/editor/blocks'
import { buildTex } from '../../src/export/tex'
import { readCv } from '../../src/import/read'
import { createProject } from '../../src/model/create'
import { setPhoto, setSectionVisible } from '../../src/model/operations'
import type { Project } from '../../src/model/schema'
import { measure } from '../../src/render/measure'
import { JPEG_30x40 } from './jpeg'
import { sampleProject } from './sample'

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i)).join('')

/** Todo lo que se puede teclear y da guerra en LaTeX. */
const HARD = [
  '& % $ # _ { } ~ ^ \\ < > [ ] | " \' ` -- --- ?` !` <<>> ,, ^^41',
  '\\end{document} \\input{x} \\end{filecontents*} *[1]',
  range(0x20, 0x7e),
  range(0xa0, 0x17f),
  '–—“”‘’…•€ΩΔΣΦαβγδλπσφω→←↔≤≥≠≈±×÷∞ 日本 🙂',
].join(' ')

function full(): Project {
  let p = setSectionVisible(sampleProject(), 'awards', true)
  p = setPhoto(p, { mime: 'image/jpeg', data: JPEG_30x40 })
  return setBlockStyle(p, measure, 'summary', { titleAlign: 'center', accent: '#9a3324' })
}

function hard(): Project {
  const p = sampleProject()
  p.header = {
    name: HARD.slice(0, 60),
    headline: '[x] *y',
    location: '{',
    email: 'a_b%c#d@ejemplo.com',
    phone: '}',
    links: [{ id: 'k', label: '[a]', url: 'ejemplo.com/a b?c=1&d=%20#e_f~g^^h{i}\\j$' }],
  }
  const sections = p.sections.map((s) => {
    if (s.kind === 'summary') return { ...s, title: '[t] & #', text: HARD }
    if (s.kind === 'experience')
      return {
        ...s,
        entries: s.entries.map((e) => ({
          ...e,
          organization: '[org]',
          roles: e.roles.map((r) => ({ ...r, title: '*[r]', bullets: [HARD, '[1]', '日', '*'] })),
        })),
      }
    if (s.kind === 'skills')
      return { ...s, entries: [{ id: 's', name: '日', items: ['[C]', '&'] }] }
    return s
  })
  let project: Project = { ...p, sections }
  project = setPhoto(project, { mime: 'image/jpeg', data: JPEG_30x40 })
  return movePhoto(project, measure, { page: 0, x: 150, y: 230, width: 35, rotation: -15 })
}

/** Cabecera mucho más alta que la foto. */
function tall(): Project {
  const p = full()
  p.header.links = Array.from({ length: 12 }, (_, i) => ({
    id: `l${i}`,
    label: `Enlace ${i + 1}`,
    url: `ejemplo.com/${i + 1}`,
  }))
  return p
}

const SAMPLES = { completo: full, dificil: hard, alto: tall, vacio: () => createProject('es') }
const names = Object.keys(SAMPLES) as (keyof typeof SAMPLES)[]

it.each(names)('prepara la muestra %s', async (name) => {
  const project = SAMPLES[name]()
  const { tex, photo } = await buildTex(project, project)
  expect(tex).toContain('\\begin{document}')
  const out = process.env.TEX_OUT
  if (!out) return
  mkdirSync(`${out}/${name}`, { recursive: true })
  writeFileSync(`${out}/${name}/cv.tex`, tex)
  if (photo) writeFileSync(`${out}/${name}/foto.jpg`, photo)
})

it.runIf(process.env.TEX_PDF).each(['completo', 'dificil'] as const)(
  'el PDF compilado de %s se vuelve a abrir',
  async (name) => {
    const read = await readCv(new Uint8Array(readFileSync(`${process.env.TEX_PDF}/${name}/cv.pdf`)))
    expect(read.ok).toBe(true)
    expect(read.ok && read.project.header).toEqual(SAMPLES[name]().header)
  },
)
