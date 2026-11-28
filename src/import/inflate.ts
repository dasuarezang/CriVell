export const MAX_UNPACKED = 40 * 1024 * 1024

export class TooBig extends Error {}

/** Descomprime parando en cuanto pasa del límite: un archivo pequeño puede inflarse sin fin. */
export async function inflate(bytes: Uint8Array, format: CompressionFormat): Promise<Uint8Array> {
  const reader = new Response(bytes as BodyInit)
    .body!.pipeThrough(new DecompressionStream(format))
    .getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_UNPACKED) {
      await reader.cancel()
      throw new TooBig()
    }
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer())
}
