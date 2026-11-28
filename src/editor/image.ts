import { jpegSize } from '../render/photo'

const MAX_BYTES = 15 * 1024 * 1024
const LONG_SIDE = 600

export type Prepared =
  | { ok: true; mime: 'image/jpeg'; data: string; ratio: number }
  | { ok: false; reason: 'type' | 'size' | 'broken' }

/**
 * Deja la imagen lista para guardarla: derecha, pequeña y sin datos añadidos (al redibujarla se
 * pierden la ubicación, la cámara y la fecha). No sale del navegador.
 */
export async function prepareImage(file: File, longSide = LONG_SIDE): Promise<Prepared> {
  if (!file.type.startsWith('image/')) return { ok: false, reason: 'type' }
  if (file.size > MAX_BYTES) return { ok: false, reason: 'size' }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, longSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')!
    // lo transparente pasa a blanco, no a negro
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const url = canvas.toDataURL('image/jpeg', 0.85)
    const data = url.slice(url.indexOf(',') + 1)
    const size = jpegSize(data)
    if (!size) return { ok: false, reason: 'broken' }
    return { ok: true, mime: 'image/jpeg', data, ratio: size.height / size.width }
  } catch {
    return { ok: false, reason: 'broken' }
  }
}
