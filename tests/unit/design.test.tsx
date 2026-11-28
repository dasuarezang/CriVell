import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button, PencilCheck, Sheet, TextField, WashiTape } from '../../src/design'

it('el folio es una región con nombre', () => {
  render(<Sheet label="Tu hoja">hola</Sheet>)
  expect(screen.getByRole('region', { name: 'Tu hoja' })).toHaveTextContent('hola')
})

it('el botón no envía formularios por accidente', () => {
  render(<Button>Vale</Button>)
  expect(screen.getByRole('button', { name: 'Vale' })).toHaveAttribute('type', 'button')
})

it('el check responde al ratón y a la barra espaciadora', async () => {
  const onChange = vi.fn()
  render(<PencilCheck checked={false} onChange={onChange} label="Experiencia" />)
  const box = screen.getByRole('checkbox', { name: 'Experiencia' })
  await userEvent.click(box)
  box.focus()
  await userEvent.keyboard(' ')
  expect(onChange.mock.calls).toEqual([[true], [true]])
})

it('la cinta es solo decoración', () => {
  const { container } = render(<WashiTape />)
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
})

it('el campo se encuentra por su etiqueta y enlaza la ayuda', async () => {
  const onChange = vi.fn()
  render(<TextField label="Tu nombre" value="" onChange={onChange} hint="Como en tu DNI" />)
  const field = screen.getByRole('textbox', { name: 'Tu nombre' })
  expect(field).toHaveAccessibleDescription('Como en tu DNI')
  await userEvent.type(field, 'A')
  expect(onChange).toHaveBeenCalledWith('A')
})
