import type { Project } from '../../model/schema'

export type QuestionProps = {
  project: Project
  /** `key` agrupa lo que se teclea seguido en un solo paso de deshacer. */
  update: (recipe: (project: Project) => Project, key?: string) => void
  next: () => void
  /** Abrir un CV guardado. */
  onFile?: (file: File) => void
}
