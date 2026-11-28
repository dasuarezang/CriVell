import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // las pruebas del PDF corren en node, sin navegador
  if (typeof localStorage !== 'undefined') localStorage.clear()
})
