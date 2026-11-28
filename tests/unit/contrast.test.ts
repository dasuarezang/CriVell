import { readFileSync } from 'node:fs'
import { contrastRatio } from '../../src/design/contrast'

const css = readFileSync('src/design/tokens.css', 'utf8')

function token(name: string): string {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!match?.[1]) throw new Error(`Falta el color ${name}`)
  return match[1]
}

it('blanco sobre negro da 21', () => {
  expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 1)
})

it.each([
  ['ink', 'cream'],
  ['graphite', 'cream'],
  ['muted', 'cream'],
  ['cream', 'ink'],
  ['cream', 'night'],
  ['graphite', 'highlight'],
  ['ink', 'highlight'],
  ['graphite', 'desk'],
  ['ink', 'desk'],
  ['graphite', 'sheet'],
  ['ink', 'sheet'],
  ['muted', 'sheet'],
] as const)('%s sobre %s cumple AA', (fg, bg) => {
  expect(contrastRatio(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5)
})
