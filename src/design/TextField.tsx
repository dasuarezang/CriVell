import { useId, type InputHTMLAttributes, type KeyboardEvent } from 'react'

type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  placeholder?: string
  type?: InputHTMLAttributes<HTMLInputElement>['type']
  autoComplete?: string
  multiline?: boolean
  /** Sustituye a lo que haría Enter (por defecto, pasar de pregunta). */
  onEnter?: () => void
}

const FIELD =
  'min-h-12 w-full border-b-2 border-graphite bg-cream/70 px-2 text-lg placeholder:text-muted disabled:opacity-60'

export function TextField({
  label,
  value,
  onChange,
  hint,
  multiline,
  onEnter,
  type = 'text',
  ...rest
}: TextFieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const common = { id, value, 'aria-describedby': hintId, ...rest }

  const onKeyDown = (event: KeyboardEvent) => {
    if (!onEnter || event.key !== 'Enter') return
    event.preventDefault()
    onEnter()
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      {multiline ? (
        <textarea
          {...common}
          rows={5}
          onChange={(event) => onChange(event.target.value)}
          className={`${FIELD} resize-y py-2`}
        />
      ) : (
        <input
          {...common}
          type={type}
          onKeyDown={onKeyDown}
          onChange={(event) => onChange(event.target.value)}
          className={FIELD}
        />
      )}
      {hint && (
        <p id={hintId} className="m-0 text-sm">
          {hint}
        </p>
      )}
    </div>
  )
}
