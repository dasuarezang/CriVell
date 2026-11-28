import type { Project } from '../model/schema'

/** Nombre del archivo que va dentro del PDF. */
export const ATTACHMENT = 'crivell.json.gz'

/** Lo que se guarda para poder volver a abrir un CV: es también la copia de seguridad. */
export const envelope = (project: Project): string => JSON.stringify({ app: 'crivell', project })

export async function pack(project: Project): Promise<Uint8Array> {
  const stream = new Response(envelope(project)).body!.pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Lo mismo en base64, para meterlo donde solo cabe texto: el Word y el .tex. */
export async function packText(project: Project): Promise<string> {
  const bytes = await pack(project)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
