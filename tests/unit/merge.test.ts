import { merge } from '../../src/store/merge'

const item = (id: string, v: string, w = '') => ({ id, v, w })

it('junta cambios en campos distintos', () => {
  expect(merge({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 })).toEqual({ a: 2, b: 3 })
})

it('si los dos tocan lo mismo gana lo de aquí', () => {
  expect(merge({ a: 1 }, { a: 2 }, { a: 3 })).toEqual({ a: 2 })
})

it('en listas con id respeta altas, bajas y cambios de los dos', () => {
  const base = [item('1', 'x'), item('2', 'x')]
  const ours = [item('1', 'nuevo'), item('2', 'x'), item('3', 'x')]
  const theirs = [item('1', 'x', 'suyo'), item('4', 'x')]
  expect(merge(base, ours, theirs)).toEqual([
    item('1', 'nuevo', 'suyo'),
    item('4', 'x'),
    item('3', 'x'),
  ])
})

it('conserva el orden que se haya cambiado aquí', () => {
  const base = [item('1', 'x'), item('2', 'x')]
  const ours = [item('2', 'x'), item('1', 'x')]
  const theirs = [item('1', 'suyo'), item('2', 'x')]
  expect(merge(base, ours, theirs)).toEqual([item('2', 'x'), item('1', 'suyo')])
})

it('una lista de textos se toma entera', () => {
  expect(merge(['a'], ['a', 'b'], ['c'])).toEqual(['a', 'b'])
})
