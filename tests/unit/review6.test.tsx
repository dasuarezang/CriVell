/** Lo que encontró la revisión de la fase 6. */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LogoField } from '../../src/app/questions/LogoField'
import i18n from 'i18next'
import { setLang } from '../../src/i18n'
import { soundsTelecom } from '../../src/model/packs'

it('si la imagen no vale, se dice con palabras', async () => {
  await setLang('es')
  render(<LogoField asset={undefined} onChange={() => {}} />)
  const user = userEvent.setup({ applyAccept: false })
  await user.upload(
    screen.getByLabelText('Añadir logotipo (opcional)'),
    new File(['%PDF'], 'logo.pdf', { type: 'application/pdf' }),
  )
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).not.toContain('photo.')
})

it('el pack de Teleco no se activa solo por decir «electrónico»', () => {
  for (const text of [
    'Comercio electrónico',
    'Comerç electrònic',
    'Música electrónica',
    'Banca electrónica',
    'Trabajo en Telecinco',
    'Telecomercial',
  ])
    expect(soundsTelecom(text), text).toBe(false)
  for (const text of [
    'Soy de telecos',
    'Telecommunications student',
    'Telecomunicacions',
    'Enginyeria electrònica',
    'Grado en Ingeniería Electrónica',
    'Electrónica de potencia',
    'Electronics engineer',
  ])
    expect(soundsTelecom(text), text).toBe(true)
})

it('en inglés la casilla vale también para quien estudia', async () => {
  await setLang('en')
  expect(i18n.t('start.telecom')).not.toMatch(/I work/)
  await setLang('es')
})
