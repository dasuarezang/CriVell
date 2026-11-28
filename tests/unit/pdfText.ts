import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

/** Texto de cada página, en el orden en que está escrito en el archivo. */
export async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const task = getDocument({ data: bytes.slice() })
  const doc = await task.promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i += 1) {
    const { items } = await (await doc.getPage(i)).getTextContent()
    pages.push(items.map((item) => ('str' in item ? item.str : '')).join(''))
  }
  await task.destroy()
  return pages
}
