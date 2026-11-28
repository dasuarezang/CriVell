import type { Project } from '../model/schema'
import { PAGE } from './grid'

export type PhotoPosition = NonNullable<Project['layout']['photo']['position']>

export const PHOTO_WIDTH = { min: 15, max: 80, start: 30 }

/** Alto y ancho de un JPEG en base64, leídos de su cabecera. */
export function jpegSize(data: string): { width: number; height: number } | null {
  let bytes: string
  try {
    // la cabecera está al principio: no hace falta descifrar la imagen entera en cada repintado
    bytes = atob(data.slice(0, 65536))
  } catch {
    return null
  }
  const at = (i: number) => bytes.charCodeAt(i)
  if (at(0) !== 0xff || at(1) !== 0xd8) return null
  let i = 2
  while (i + 8 < bytes.length && at(i) === 0xff) {
    const marker = at(i + 1)
    // los marcadores que describen la imagen; C4, C8 y CC son otra cosa
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { height: (at(i + 5) << 8) | at(i + 6), width: (at(i + 7) << 8) | at(i + 8) }
    i += 2 + ((at(i + 2) << 8) | at(i + 3))
  }
  return null
}

/** Alto de la foto por cada unidad de ancho; `null` si no hay foto que enseñar. */
export function photoRatio(project: Project): number | null {
  const { assetId, visible } = project.layout.photo
  const asset = visible && assetId ? project.assets[assetId] : undefined
  const size = asset && jpegSize(asset.data)
  return size && size.width ? size.height / size.width : null
}

/** Alto máximo en su sitio de plantilla: una imagen alargada se estrecha. */
const HOME_HEIGHT = 60

/** Donde la pone la plantilla: arriba a la derecha. */
export const homePosition = (ratio: number): PhotoPosition => {
  const width = Math.min(PHOTO_WIDTH.start, HOME_HEIGHT / ratio)
  return {
    page: 0,
    x: PAGE.width - PAGE.margin - width,
    y: PAGE.margin,
    width,
    rotation: 0,
  }
}

/** Lo que ocupa, ya girada. */
export function turnedSize(width: number, height: number, rotation: number) {
  const angle = (rotation * Math.PI) / 180
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))]
  return { width: width * cos + height * sin, height: width * sin + height * cos }
}

/** Ajusta tamaño, giro y sitio para que la foto entera quede dentro de la hoja. */
export function keepInside(position: PhotoPosition, ratio: number): PhotoPosition {
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
  const round = (v: number) => Math.round(v * 100) / 100
  const rotation = Math.round(((((position.rotation + 180) % 360) + 360) % 360) - 180)
  let width = clamp(position.width, PHOTO_WIDTH.min, PHOTO_WIDTH.max)
  const turned = turnedSize(width, width * ratio, rotation)
  const shrink = Math.min(1, PAGE.width / turned.width, PAGE.height / turned.height)
  width *= shrink
  const height = width * ratio
  const half = { x: (turned.width * shrink) / 2, y: (turned.height * shrink) / 2 }
  const cx = clamp(position.x + width / 2, half.x, PAGE.width - half.x)
  const cy = clamp(position.y + height / 2, half.y, PAGE.height - half.y)
  return {
    page: Math.max(0, Math.round(position.page)),
    x: round(cx - width / 2),
    y: round(cy - height / 2),
    width: round(width),
    rotation,
  }
}
