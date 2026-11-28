import { readFileSync } from 'node:fs'
import type { FontName } from '../../src/render/measure'

const file = (name: FontName) => new Uint8Array(readFileSync(`public/fonts/lmroman10-${name}.otf`))

export const fontFiles = () => ({
  regular: file('regular'),
  bold: file('bold'),
  italic: file('italic'),
})
