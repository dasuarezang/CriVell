import { z } from 'zod'

export const CURRENT_VERSION = 2
export const COLUMNS = 12

const text = z.string()
const id = z.string().min(1)
const texts = z.array(text)
const assetRef = id.nullable()

const DATE = /^(\d{4}(-(0[1-9]|1[0-2]))?)?$/
const date = z.string().regex(DATE)

const period = z.strictObject({
  start: date,
  end: z.union([date, z.literal('present')]),
  // sustituye a las fechas cuando no encajan en un rango ("veranos de 2023 a 2025")
  text,
})

const position = z.strictObject({
  id,
  organization: text,
  logo: assetRef,
  location: text,
  roles: z.array(z.strictObject({ id, title: text, period, bullets: texts })),
  quote: z.strictObject({ text, author: text, role: text }).nullable(),
})

const base = { id, visible: z.boolean(), title: text }

const listOf = <K extends string, S extends z.ZodRawShape>(kind: K, entry: S) =>
  z.strictObject({
    ...base,
    kind: z.literal(kind),
    entries: z.array(z.strictObject({ id, ...entry })),
  })

const section = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('summary'), text }),
  listOf('experience', position.shape),
  listOf('volunteering', position.shape),
  listOf('education', {
    degree: text,
    school: text,
    logo: assetRef,
    period,
    details: text,
    highlights: texts,
  }),
  listOf('projects', { title: text, period, tags: texts, bullets: texts, link: text }),
  listOf('skills', { name: text, items: texts }),
  listOf('languages', { name: text, level: text }),
  listOf('certifications', { title: text, issuer: text, logo: assetRef, date }),
  listOf('publications', { title: text, venue: text, date, link: text }),
  listOf('awards', { title: text, issuer: text, date, description: text }),
  listOf('custom', { title: text, body: text }),
])

const block = z
  .strictObject({
    id,
    sectionId: id,
    entryId: id.nullable(),
    page: z.number().int().min(0),
    col: z
      .number()
      .int()
      .min(0)
      .max(COLUMNS - 1),
    span: z.number().int().min(3).max(COLUMNS),
    y: z.number().min(0),
    // solo lleva estilo: la posición la sigue poniendo la plantilla
    auto: z.literal(true).optional(),
    style: z.strictObject({
      frame: z.boolean(),
      titleAlign: z.enum(['left', 'center']),
      accent: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .nullable(),
    }),
  })
  .refine((b) => b.col + b.span <= COLUMNS)

/** Lo más que cabe de adorno: con más, el archivo no se podría volver a abrir. */
export const DECOR_LIMITS = { points: 60_000, text: 20_000, images: 12 }

export const BACKGROUNDS = [
  'template',
  'plain',
  'grid',
  'lined',
  'dots',
  'kraft',
  'aged',
  'image',
] as const
export const ART_STYLES = ['notebook', 'typewriter', 'collage'] as const

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const number = z.number().finite()

/** Lo común a las piezas sueltas: su centro, en milímetros, y el apartado al que van pegadas. */
const piece = {
  id,
  page: z.number().int().min(0).max(50),
  x: number,
  y: number,
  rotation: number,
  anchor: z.strictObject({ block: id, dx: number, dy: number }).nullable(),
}

const decor = z.discriminatedUnion('kind', [
  z.strictObject({
    ...piece,
    kind: z.literal('sticker'),
    name: id,
    width: number.positive().max(300),
    color,
    text: z.string().max(200),
  }),
  z.strictObject({
    ...piece,
    kind: z.literal('text'),
    text: z.string().max(2000),
    size: number.min(8).max(72),
    color,
    font: z.enum(['body', 'hand']),
  }),
  z.strictObject({
    ...piece,
    kind: z.literal('image'),
    assetId: id,
    width: number.positive().max(300),
  }),
  z.strictObject({
    ...piece,
    kind: z.literal('stroke'),
    tool: z.enum(['pencil', 'pen', 'marker']),
    color,
    width: number.positive().max(20),
    scale: number.positive().max(20),
    // x, y, x, y… desde el centro
    points: z.array(number).min(2).max(4000),
  }),
])

export const projectSchema = z
  .strictObject({
    schemaVersion: z.literal(CURRENT_VERSION),
    id,
    cvType: z.enum(['general', 'student', 'phd', 'industry', 'faculty']),
    pack: z.enum(['generic', 'telecom']),
    template: z.enum(['ats', 'modern', 'word', 'art']),
    cvLanguage: z.enum(['es', 'ca', 'en']),
    header: z.strictObject({
      name: text,
      headline: text,
      location: text,
      email: text,
      phone: text,
      links: z.array(z.strictObject({ id, label: text, url: text })),
    }),
    sections: z.array(section),
    layout: z.strictObject({
      // vacío: vale la colocación de la plantilla
      blocks: z.array(block),
      photo: z.strictObject({
        assetId: assetRef,
        visible: z.boolean(),
        // vacío: donde la ponga la plantilla
        position: z
          .strictObject({
            page: z.number().int().min(0),
            x: z.number(),
            y: z.number(),
            width: z.number().positive(),
            rotation: z.number(),
          })
          .nullable(),
      }),
      // dibujos, pegatinas, textos e imágenes sueltos
      decor: z.array(decor).max(500),
      background: z.strictObject({ kind: z.enum(BACKGROUNDS), assetId: assetRef }),
      // hojas añadidas a mano, además de las que pida el contenido
      extraPages: z.number().int().min(0).max(10),
      artStyle: z.enum(ART_STYLES),
    }),
    assets: z.record(id, z.strictObject({ mime: text, data: text })),
  })
  .superRefine((project, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })

    const ids = project.sections.map((s) => s.id)
    if (new Set(ids).size !== ids.length) issue('apartados repetidos')

    const unique = (list: { id: string }[]) => new Set(list.map((x) => x.id)).size === list.length
    if (!project.sections.every((s) => s.kind === 'summary' || unique(s.entries)))
      issue('entradas repetidas')
    if (!unique(project.layout.blocks)) issue('bloques repetidos')
    const exists = (block: { sectionId: string; entryId: string | null }) => {
      if (block.sectionId === 'header') return block.entryId === null
      const found = project.sections.find((s) => s.id === block.sectionId)
      if (!found || block.entryId === null) return !!found
      return found.kind !== 'summary' && found.entries.some((e) => e.id === block.entryId)
    }
    if (!project.layout.blocks.every(exists)) issue('bloque sin contenido')

    if (!unique(project.layout.decor)) issue('piezas repetidas')
    let points = 0
    let words = 0
    const pictures = new Set<string>()
    for (const d of project.layout.decor) {
      if (d.kind === 'stroke') points += d.points.length
      else if (d.kind === 'image') pictures.add(d.assetId)
      else words += d.text.length
    }
    if (
      points > DECOR_LIMITS.points ||
      words > DECOR_LIMITS.text ||
      pictures.size > DECOR_LIMITS.images
    )
      issue('demasiado adorno')
    const used = [project.layout.photo.assetId, project.layout.background.assetId]
    for (const d of project.layout.decor) if (d.kind === 'image') used.push(d.assetId)
    for (const s of project.sections)
      if (s.kind !== 'summary')
        for (const entry of s.entries) if ('logo' in entry) used.push(entry.logo)
    if (used.some((ref) => ref !== null && !Object.hasOwn(project.assets, ref)))
      issue('imagen perdida')
  })

export type Project = z.infer<typeof projectSchema>
export type Section = Project['sections'][number]
export type SectionKind = Section['kind']
export type Block = Project['layout']['blocks'][number]
export type Piece = Project['layout']['decor'][number]
export type BackgroundKind = (typeof BACKGROUNDS)[number]
export type ArtStyle = (typeof ART_STYLES)[number]
