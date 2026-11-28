import type { Project } from '../model/schema'

/** Nombre del archivo que va dentro del PDF. */
export const ATTACHMENT = 'crivell.json.gz'

/** Lo que se guarda para poder volver a abrir un CV: es también la copia de seguridad. */
export const envelope = (project: Project): string => JSON.stringify({ app: 'crivell', project })

export async function pack(project: Project): Promise<Uint8Array> {
  const stream = new Response(envelope(project)).body!.pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
