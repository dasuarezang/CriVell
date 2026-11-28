import type { Project } from '../model/schema'
import { envelope } from './payload'
import type { FontName } from '../render/measure'

export function fileName(project: Project, end = '.pdf'): string {
  const name = project.header.name
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
  return `${name ? `CV - ${name}` : 'CV'}${end}`
}

async function font(name: FontName) {
  const response = await fetch(`/fonts/lmroman10-${name}.otf`)
  if (!response.ok) throw new Error(`falta la letra ${name}`)
  return new Uint8Array(await response.arrayBuffer())
}

function save(content: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // algunos navegadores aún están leyendo el archivo
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const downloadBackup = (project: Project) =>
  save(envelope(project), 'application/json', fileName(project, '.crivell.json'))

export type PdfOptions = {
  /** Lo que se guarda dentro para volver a abrirlo. */
  data: Project | null
  /** Lleva todo, también lo oculto: el nombre lo dice para no mandarlo sin querer. */
  editable: boolean
}

/** Genera el PDF en el navegador y lo guarda. La librería se carga solo al pedirlo. */
export async function downloadPdf(
  project: Project,
  { data, editable }: PdfOptions,
): Promise<{ missing: string[] }> {
  const [{ buildPdf }, regular, bold, italic] = await Promise.all([
    import('./pdf'),
    font('regular'),
    font('bold'),
    font('italic'),
  ])
  const { bytes, missing } = await buildPdf(project, { regular, bold, italic }, data)

  const name = fileName(project, editable ? ' (editable).pdf' : '.pdf')
  save(bytes as BlobPart, 'application/pdf', name)
  return { missing }
}
