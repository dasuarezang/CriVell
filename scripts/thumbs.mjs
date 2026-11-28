// Hace las miniaturas que se ven antes de escribir nada: npm run build && node scripts/thumbs.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer, preview } from 'vite'

const SHEETS = ['ats', 'word', 'modern', 'art']
const LANGUAGES = { es: 'Castellano', ca: 'Català', en: 'English' }

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const { createProject } = await vite.ssrLoadModule('/src/model/create.ts')
const { envelope } = await vite.ssrLoadModule('/src/export/payload.ts')
const { sampleCv } = await vite.ssrLoadModule('/scripts/sampleCv.ts')
const server = await preview({ preview: { port: 4181, strictPort: true } })
const browser = await chromium.launch()
mkdirSync('public/thumbs', { recursive: true })

for (const [lang, label] of Object.entries(LANGUAGES)) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1600 },
    deviceScaleFactor: 2,
    locale: 'es-ES',
  })
  await page.goto('http://localhost:4181/#template')
  await page.locator('fieldset:enabled').first().waitFor()
  await page.getByTestId('open-cv').setInputFiles({
    name: 'cv.json',
    mimeType: 'application/json',
    buffer: Buffer.from(envelope(sampleCv(createProject(lang), lang))),
  })
  await page.getByRole('textbox').first().waitFor()
  await page.getByRole('button', { name: label }).click()
  await page.evaluate(() => (location.hash = 'template'))
  const thumbs = page.locator('[data-thumb] svg')
  await thumbs.first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  for (const [i, sheet] of SHEETS.entries()) {
    const png = await thumbs.nth(i).screenshot()
    // a 420 de ancho y en WebP: unas decenas de KB
    const webp = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 420
      canvas.height = 594
      const context = canvas.getContext('2d')
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, 420, 594)
      return canvas.toDataURL('image/webp', 0.86).split(',')[1]
    }, png.toString('base64'))
    writeFileSync(`public/thumbs/${sheet}-${lang}.webp`, Buffer.from(webp, 'base64'))
  }
  await page.close()
}

await browser.close()
await server.close()
await vite.close()
