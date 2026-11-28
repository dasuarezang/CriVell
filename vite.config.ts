import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // GitHub Pages la sirve desde una subcarpeta (/CriVell/); en local, desde la raíz
  base: process.env.BASE_PATH ?? '/',
  // mayor.menor: es lo que se escribe en el PDF
  define: { __APP_VERSION__: JSON.stringify(pkg.version.split('.').slice(0, 2).join('.')) },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/unit/setup.ts',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    // las pruebas que recorren la interfaz pasan de 5 s con la máquina cargada
    testTimeout: 15_000,
  },
})
