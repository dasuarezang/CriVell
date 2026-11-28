import type { Read } from './read'

/** Leer un CV de verdad cuesta menos de un segundo, también en un móvil modesto. */
const PATIENCE_MS = 15_000

/**
 * Lee el archivo en un hilo aparte: uno preparado para colgar al lector solo cuelga ese hilo,
 * que se corta, y la página sigue respondiendo.
 */
export async function readFile(bytes: Uint8Array): Promise<Read> {
  if (typeof Worker === 'undefined') return (await import('./read')).readCv(bytes)
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  return new Promise((resolve) => {
    const done = (result: Read) => {
      clearTimeout(timer)
      worker.terminate()
      resolve(result)
    }
    const timer = setTimeout(() => done({ ok: false, reason: 'too-big' }), PATIENCE_MS)
    worker.onmessage = (event: MessageEvent<Read>) => done(event.data)
    worker.onerror = () => done({ ok: false, reason: 'damaged' })
    worker.postMessage(bytes)
  })
}
