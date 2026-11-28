import type { Project } from '../model/schema'
import { layoutSheet, withNamePlaceholder } from '../render/layout'
import { measure } from '../render/measure'

/** Los bloques tal y como se ven en pantalla; uno repartido entre hojas sale una vez por hoja. */
export const placedBlocks = (project: Project) =>
  layoutSheet(withNamePlaceholder(project, '·'), measure).pages.flat()
