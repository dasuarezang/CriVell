import { readFileSync } from 'node:fs'
import { FACES } from '../../src/render/fonts'
import type { FontName } from '../../src/render/measure'

const file = (name: FontName) => new Uint8Array(readFileSync(`public/fonts/${FACES[name].file}`))

export const fontFiles = () =>
  Object.fromEntries((Object.keys(FACES) as FontName[]).map((n) => [n, file(n)])) as Record<
    FontName,
    Uint8Array
  >
