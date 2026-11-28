// `crypto.randomUUID` no existe sin https (p. ej. al probar desde el móvil por la red local)
export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
