import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { JPEG_30x40 } from '../unit/jpeg'

const SECRET = 'SECRETO-41.3874N'

/** Un JPEG con datos EXIF: un texto privado y la orden de girarlo 90 grados. */
function jpegWithExif() {
  const plain = Buffer.from(JPEG_30x40, 'base64')
  // TIFF mínimo: una sola etiqueta, Orientation (0x0112) = 6
  const tiff = Buffer.from('4d4d002a000000080001011200030000000100060000' + '00000000', 'hex')
  const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff, Buffer.from(SECRET)])
  const head = Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255])
  return Buffer.concat([plain.subarray(0, 2), head, body, plain.subarray(2)])
}

async function choose(page: Page, buffer: Buffer, name = 'yo.jpg') {
  await page
    .getByLabel(/Elegir una foto|Cambiar la foto/)
    .setInputFiles({ name, mimeType: 'image/jpeg', buffer })
}

test('la foto llega derecha, sin datos añadidos, y sale en el PDF', async ({ page }) => {
  await page.goto('/#photo')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  await choose(page, jpegWithExif())

  const preview = page.locator('fieldset img')
  await expect(preview).toBeVisible()
  const stored = await preview.evaluate((img) => {
    const image = img as HTMLImageElement
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      data: atob(image.src.split(',')[1]!),
    }
  })
  // girada como pedía la cámara
  expect([stored.width, stored.height]).toEqual([40, 30])
  expect(stored.data).not.toContain('Exif')
  expect(stored.data).not.toContain(SECRET)

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])

  await page.reload()
  await expect(preview).toBeVisible()

  await page.evaluate(() => (window.location.hash = 'download'))
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar PDF' }).click(),
  ])
  const pdf = readFileSync(await download.path()).toString('latin1')
  expect(pdf).toContain('/Subtype /Image')
  expect(pdf).not.toContain(SECRET)
})

test('una imagen rota avisa y se puede seguir', async ({ page }) => {
  await page.goto('/#photo')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  await choose(page, Buffer.from('esto no es una foto'))
  await expect(page.getByRole('alert')).toContainText('No se ha podido abrir la imagen')
  await choose(page, jpegWithExif())
  await expect(page.locator('fieldset img')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('en la hoja se arrastra y la página sigue sin infracciones ni scroll lateral', async ({
  page,
}) => {
  await page.goto('/#photo')
  await expect(page.locator('fieldset').first()).toBeEnabled()
  await choose(page, jpegWithExif())
  const tab = page.getByRole('button', { name: 'Tu hoja' })
  if (await tab.isVisible()) await tab.click()

  const photo = page.getByRole('button', { name: 'Bloque Foto' })
  await photo.click()
  const before = (await photo.boundingBox())!
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
  await page.mouse.down()
  await page.mouse.move(before.x - 80, before.y + 120, { steps: 5 })
  await page.mouse.up()
  expect((await photo.boundingBox())!.x).toBeLessThan(before.x - 40)
  await page.getByRole('slider', { name: 'Giro' }).fill('20')

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
