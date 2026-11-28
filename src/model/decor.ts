import { newId } from './ids'
import type { ArtStyle, BackgroundKind, Piece, Project } from './schema'

// Como en operations.ts: si no cambia nada, se devuelve el mismo objeto.

type At = { page: number; x: number; y: number }
type Asset = Project['assets'][string]

const base = (at: At) => ({ id: newId(), ...at, rotation: 0, anchor: null })
const round = (v: number) => Math.round(v * 10) / 10

export const newSticker = (name: string, at: At, color = '#2b4c9b', text = ''): Piece => ({
  ...base(at),
  kind: 'sticker',
  name,
  width: 30,
  color,
  text,
})

export const newText = (text: string, at: At): Piece => ({
  ...base(at),
  kind: 'text',
  text,
  size: 14,
  color: '#2b2b2b',
  font: 'hand',
})

/** `assetId` lo pone `addPiece` al guardar la imagen. */
export const newImage = (at: At): Piece => ({ ...base(at), kind: 'image', assetId: '?', width: 40 })

/** De puntos en la hoja a un trazo con su centro y sus puntos medidos desde él. */
export function newStroke(
  tool: 'pencil' | 'pen' | 'marker',
  color: string,
  width: number,
  points: number[],
  page: number,
): Piece {
  const xs = points.filter((_, i) => i % 2 === 0)
  const ys = points.filter((_, i) => i % 2 === 1)
  const x = round((Math.min(...xs) + Math.max(...xs)) / 2)
  const y = round((Math.min(...ys) + Math.max(...ys)) / 2)
  return {
    ...base({ page, x, y }),
    kind: 'stroke',
    tool,
    color,
    width,
    scale: 1,
    points: points.map((v, i) => round(v - (i % 2 ? y : x))),
  }
}

const withLayout = (project: Project, patch: Partial<Project['layout']>): Project => ({
  ...project,
  layout: { ...project.layout, ...patch },
})

/** Quita las imágenes que ya no usa nadie, entre las candidatas. */
function drop(project: Project, assetId: string | null): Project {
  if (!assetId) return project
  const { photo, background, decor } = project.layout
  const used =
    photo.assetId === assetId ||
    background.assetId === assetId ||
    decor.some((d) => d.kind === 'image' && d.assetId === assetId) ||
    project.sections.some(
      (s) => s.kind !== 'summary' && s.entries.some((e) => 'logo' in e && e.logo === assetId),
    )
  if (used) return project
  const assets = { ...project.assets }
  delete assets[assetId]
  return { ...project, assets }
}

export function addPiece(project: Project, piece: Piece, asset?: Asset): Project {
  let next = project
  let added = piece
  if (piece.kind === 'image' && asset) {
    const assetId = newId()
    next = { ...project, assets: { ...project.assets, [assetId]: asset } }
    added = { ...piece, assetId }
  }
  return withLayout(next, { decor: [...next.layout.decor, added] })
}

export function updatePiece(project: Project, id: string, patch: Record<string, unknown>): Project {
  const found = project.layout.decor.find((d) => d.id === id)
  if (!found) return project
  const same = Object.entries(patch).every(
    ([key, value]) => JSON.stringify(found[key as keyof Piece]) === JSON.stringify(value),
  )
  if (same) return project
  return withLayout(project, {
    decor: project.layout.decor.map((d) => (d === found ? ({ ...d, ...patch } as Piece) : d)),
  })
}

export function duplicatePiece(project: Project, id: string): Project {
  const found = project.layout.decor.find((d) => d.id === id)
  if (!found) return project
  const copy = { ...found, id: newId(), x: found.x + 4, y: found.y + 4, anchor: null }
  return withLayout(project, { decor: [...project.layout.decor, copy] })
}

export function removePiece(project: Project, id: string): Project {
  const found = project.layout.decor.find((d) => d.id === id)
  if (!found) return project
  const next = withLayout(project, { decor: project.layout.decor.filter((d) => d !== found) })
  return drop(next, found.kind === 'image' ? found.assetId : null)
}

export function setBackground(project: Project, kind: BackgroundKind, asset?: Asset): Project {
  const { background } = project.layout
  if (background.kind === kind && !asset) return project
  if (kind === 'image' && !asset) return project
  const assetId = kind === 'image' ? newId() : null
  const assets = assetId ? { ...project.assets, [assetId]: asset! } : project.assets
  const next = withLayout({ ...project, assets }, { background: { kind, assetId } })
  return drop(next, background.assetId)
}

export const addPage = (project: Project): Project =>
  project.layout.extraPages >= 10
    ? project
    : withLayout(project, { extraPages: project.layout.extraPages + 1 })

/** Quita una hoja añadida; lo que tuviera pasa a la anterior. */
export function removePage(project: Project, page: number): Project {
  const { extraPages, decor, photo } = project.layout
  if (extraPages === 0 || page === 0) return project
  const back = (n: number) => (n >= page ? n - 1 : n)
  const position = photo.position
  return withLayout(project, {
    extraPages: extraPages - 1,
    decor: decor.map((d) => (d.page >= page ? { ...d, page: back(d.page) } : d)),
    photo: position ? { ...photo, position: { ...position, page: back(position.page) } } : photo,
    blocks: project.layout.blocks.map((b) => (b.page >= page ? { ...b, page: back(b.page) } : b)),
  })
}

export const setArtStyle = (project: Project, artStyle: ArtStyle): Project =>
  project.layout.artStyle === artStyle ? project : withLayout(project, { artStyle })
