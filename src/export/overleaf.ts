import type { Project } from '../model/schema'
import { texFile } from './download'

/**
 * Lo que se enviará, ya preparado: así el envío ocurre en el mismo clic y el navegador no lo toma
 * por una ventana emergente.
 */
export async function overleafFields(project: Project, data: Project | null) {
  const { bytes, end } = await texFile(project, data)
  const fields: Record<string, string> = { engine: 'pdflatex' }
  if (end === '.tex') fields.encoded_snip = encodeURIComponent(new TextDecoder().decode(bytes))
  else {
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000)
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    fields.snip_uri = `data:application/zip;base64,${btoa(binary)}`
  }
  return fields
}

export function sendToOverleaf(fields: Record<string, string>) {
  const form = document.createElement('form')
  form.method = 'post'
  form.action = 'https://www.overleaf.com/docs'
  form.target = '_blank'
  form.rel = 'noopener noreferrer'
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.append(input)
  }
  document.body.append(form)
  form.submit()
  form.remove()
}
