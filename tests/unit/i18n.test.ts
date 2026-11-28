import { resolveLang, setLang } from '../../src/i18n'
import { ca } from '../../src/i18n/ca'
import { en } from '../../src/i18n/en'
import { es } from '../../src/i18n/es'

function entries(node: object, prefix = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]): [string, string][] =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value]]
      : entries(value as object, `${prefix}${key}.`),
  )
}
const keys = (dict: object) =>
  entries(dict)
    .map(([key]) => key)
    .sort()

afterEach(() => vi.restoreAllMocks())

it.each([
  [null, ['fr-FR'], 'es'],
  [null, ['ca-ES', 'es'], 'ca'],
  [null, [], 'es'],
  ['en', ['ca'], 'en'],
  ['xx', ['en-GB'], 'en'],
] as const)('resolveLang(%s, %j) = %s', (stored, browser, expected) => {
  expect(resolveLang(stored, browser)).toBe(expected)
})

it('los tres idiomas tienen las mismas claves y ninguna vacía', () => {
  expect(keys(ca)).toEqual(keys(es))
  expect(keys(en)).toEqual(keys(es))
  for (const dict of [es, ca, en])
    for (const [key, value] of entries(dict)) expect(value.trim(), key).not.toBe('')
})

it('ningún texto lleva rayas largas ni jerga', () => {
  for (const dict of [es, ca, en])
    for (const [key, value] of entries(dict)) expect(value, key).not.toMatch(/[—–]|JSON|m[oòó]dul/i)
})

it('setLang cambia el idioma del documento y lo recuerda', async () => {
  await setLang('en')
  expect(document.documentElement.lang).toBe('en')
  expect(localStorage.getItem('crivell.lang')).toBe('en')
})

it('setLang funciona con el almacenamiento bloqueado', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('bloqueado')
  })
  await setLang('ca')
  expect(document.documentElement.lang).toBe('ca')
})
