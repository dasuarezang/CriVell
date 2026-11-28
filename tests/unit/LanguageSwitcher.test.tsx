import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setLang } from '../../src/i18n'
import { LanguageSwitcher } from '../../src/i18n/LanguageSwitcher'

it('marca el idioma elegido', async () => {
  await setLang('es')
  render(<LanguageSwitcher />)
  const catalan = screen.getByRole('button', { name: 'Català' })
  expect(catalan).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(catalan)
  expect(catalan).toHaveAttribute('aria-pressed', 'true')
  expect(document.documentElement.lang).toBe('ca')
})
