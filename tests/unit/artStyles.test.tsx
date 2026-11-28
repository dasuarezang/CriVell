import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { contrastRatio } from '../../src/design/contrast'
import { setLang } from '../../src/i18n'
import { setArtStyle } from '../../src/model/decor'
import { ART_STYLES, type ArtStyle, type Project } from '../../src/model/schema'
import { PAGE } from '../../src/render/grid'
import { layoutSheet } from '../../src/render/layout'
import { measure } from '../../src/render/measure'
import { missingChars } from '../../src/render/missing'
import { themeFor } from '../../src/render/themes'
import { usedFonts } from '../../src/render/used'
import { createProjectStore } from '../../src/store/projectStore'
import { memoryStorage } from './memoryStorage'
import { sampleProject } from './sample'

const art = (style: ArtStyle): Project =>
  setArtStyle({ ...sampleProject(), template: 'art' }, style)

it('cada estilo tiene su letra', () => {
  const fonts = (style: ArtStyle) => usedFonts(layoutSheet(art(style), measure).pages)
  expect(fonts('notebook')).toContain('hand')
  expect(fonts('typewriter')).toEqual(expect.arrayContaining(['type', 'typeBold']))
  expect(fonts('typewriter')).not.toContain('hand')
  expect(fonts('collage')).toEqual(expect.arrayContaining(['hand', 'sansBold']))
})

it('el estilo solo cuenta en la hoja artística', () => {
  const classic = setArtStyle(sampleProject(), 'typewriter')
  expect(themeFor(classic).body).toBe('regular')
})

it.each(ART_STYLES)('en %s todo se lee sobre su papel y no faltan letras', (style) => {
  const theme = themeFor(art(style))
  const paper = theme.page()[0]!
  if (paper.kind !== 'rect') throw new Error('la primera capa es el papel')
  for (const color of [theme.ink, theme.soft, theme.accent, theme.date, theme.header.name])
    expect(contrastRatio(color, paper.color), color).toBeGreaterThanOrEqual(4.5)
  expect(missingChars(art(style))).toEqual([])
  expect(layoutSheet(art(style), measure).warnings).toEqual([])
})

it('los recortes del collage se quedan en los márgenes', () => {
  const [, ...cuts] = themeFor(art('collage')).page()
  expect(cuts.length).toBeGreaterThan(2)
  for (const cut of cuts) {
    if (cut.kind !== 'rect') throw new Error('solo recortes rectos')
    const left = cut.x + cut.w <= PAGE.margin
    const right = cut.x >= PAGE.width - PAGE.margin
    const top = cut.y + cut.h <= PAGE.margin - 2
    const bottom = cut.y >= PAGE.height - PAGE.margin + 2
    expect(left || right || top || bottom, JSON.stringify(cut)).toBe(true)
  }
})

it('el estilo se elige junto a la hoja Cuaderno', async () => {
  window.history.replaceState(null, '', '/#template')
  await setLang('es')
  const project = { ...sampleProject(), template: 'art' as const }
  const store = createProjectStore(memoryStorage({ revision: 1, project }).storage)
  await store.getState().load('es')
  render(<App store={store} />)
  const styles = screen.getByRole('radiogroup', { name: 'Estilo de la hoja artística' })
  await userEvent.click(within(styles).getByRole('radio', { name: 'Máquina de escribir' }))
  expect(store.getState().project.layout.artStyle).toBe('typewriter')
})
