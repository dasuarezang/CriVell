import { COLUMNS } from '../model/schema'

/** A4 en milímetros. */
export const PAGE = { width: 210, height: 297, margin: 15 }
export const MIN_MARGIN = 10
export const GUTTER = 3
export const STEP = 2
export const BLOCK_GAP = 4

const COLUMN = (PAGE.width - 2 * PAGE.margin - (COLUMNS - 1) * GUTTER) / COLUMNS

export const columnX = (col: number) => PAGE.margin + col * (COLUMN + GUTTER)
export const spanWidth = (span: number) => span * COLUMN + (span - 1) * GUTTER
