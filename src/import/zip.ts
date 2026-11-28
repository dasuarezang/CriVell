import { inflate, TooBig, MAX_UNPACKED } from './inflate'

const MAX_ENTRIES = 1000

export type Entry = { name: string; read: () => Promise<Uint8Array> }

/**
 * Lee el índice de un zip sin descomprimir nada hasta que se pide, y con el mismo límite que el
 * resto: un zip ajeno no puede agotar la memoria.
 */
export function zipEntries(bytes: Uint8Array): Entry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // la ficha final está al final, detrás de un comentario de como mucho 64 KB
  let end = bytes.length - 22
  while (end >= 0 && end > bytes.length - 22 - 0x10000 && view.getUint32(end, true) !== 0x06054b50)
    end -= 1
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new Error('zip sin índice')
  const count = view.getUint16(end + 10, true)
  if (count > MAX_ENTRIES) throw new TooBig()
  let at = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  // el límite es para todo el zip: muchas partes grandes también agotarían la memoria
  let left = MAX_UNPACKED
  const counted = (data: Uint8Array) => {
    left -= data.length
    if (left < 0) throw new TooBig()
    return data
  }

  return Array.from({ length: count }, () => {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('zip dañado')
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const local = view.getUint32(at + 42, true)
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength))
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
    return {
      name,
      read: async () => {
        const start =
          local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
        const data = bytes.subarray(start, start + size)
        if (method === 8) return counted(await inflate(data, 'deflate-raw'))
        if (method !== 0) throw new Error('compresión desconocida')
        return counted(data)
      },
    }
  })
}
