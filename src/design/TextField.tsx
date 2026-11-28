import { useId } from 'react'

type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
}

export function TextField({ label, value, onChange, hint }: TextFieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        aria-describedby={hintId}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 w-full border-b-2 border-graphite bg-cream/70 px-2 text-lg"
      />
      {hint && (
        <p id={hintId} className="m-0 text-sm">
          {hint}
        </p>
      )}
    </div>
  )
}
