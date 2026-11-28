import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../../src/app/App'
import { setLang } from '../../src/i18n'

beforeEach(() => setLang('es'))

const sheet = () => screen.getByRole('region', { name: 'Tu hoja' })

it('la cabecera es solo el nombre y el selector de idioma, sin lemas', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'CriVell' })).toBeInTheDocument()
  expect(screen.getByRole('banner')).toHaveTextContent(/^CriVellCastellanoCatalàEnglish$/)
  expect(screen.queryByRole('heading', { level: 2 })).toHaveTextContent('Tu nombre')
  expect(screen.getByRole('group', { name: 'Idioma' })).toBeInTheDocument()
})

it('el nombre escrito aparece en la hoja', async () => {
  render(<App />)
  await userEvent.type(screen.getByRole('textbox', { name: '¿Cómo te llamas?' }), 'Júlia Soler')
  expect(within(sheet()).getByRole('heading', { name: 'Júlia Soler' })).toBeInTheDocument()
})

it('desmarcar un apartado lo quita de la hoja', async () => {
  render(<App />)
  expect(within(sheet()).getByRole('heading', { name: 'Proyectos' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Proyectos' }))
  expect(within(sheet()).queryByRole('heading', { name: 'Proyectos' })).not.toBeInTheDocument()
})

it('cambiar de idioma traduce la portada', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'English' }))
  expect(screen.getByRole('textbox', { name: 'What is your name?' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Your page' })).toBeInTheDocument()
})

it('la portada no lleva adornos fijos', () => {
  const { container } = render(<App />)
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  expect(container.querySelector('mark')).toBeNull()
})
