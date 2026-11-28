import type { Measure } from '../../src/render/measure'
import { wrap } from '../../src/render/wrap'

const m: Measure = (text) => text.length // 1 mm por carácter

it('parte por palabras', () => {
  expect(wrap('uno dos tres', 7, 'regular', 10, m)).toEqual(['uno dos', 'tres'])
})

it('una palabra enorme se parte por caracteres y no pierde nada', () => {
  const lines = wrap('https://ejemplo.com/ruta', 10, 'regular', 10, m)
  expect(lines.every((l) => l.length <= 10)).toBe(true)
  expect(lines.join('')).toBe('https://ejemplo.com/ruta')
})

it('respeta los saltos de línea', () => {
  expect(wrap('a\n\nb', 10, 'regular', 10, m)).toEqual(['a', '', 'b'])
})

it('no se cuelga si no cabe ni una letra', () => {
  expect(wrap('abc', 0, 'regular', 10, m)).toEqual(['a', 'b', 'c'])
})
