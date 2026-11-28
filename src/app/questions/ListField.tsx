import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'

type ListProps = {
  label: string
  values: string[]
  /** `index` es la línea que se está escribiendo; sin él, se han añadido o quitado líneas. */
  onChange: (values: string[], index?: number) => void
  placeholder?: string
}

export function ListField({ label, values, onChange, placeholder }: ListProps) {
  const { t } = useTranslation()
  const rows = values.length ? values : ['']
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  // la línea nueva aún no existe al pulsar Enter: se enfoca en cuanto aparece
  const pending = useRef<number | null>(null)

  useEffect(() => {
    if (pending.current === null) return
    inputs.current[pending.current]?.focus()
    pending.current = null
  }, [rows.length])

  const addAfter = (i: number) => {
    if (!rows[i]?.trim()) return inputs.current[i]?.focus()
    onChange([...rows.slice(0, i + 1), '', ...rows.slice(i + 1)])
    pending.current = i + 1
  }

  const onKeyDown = (event: KeyboardEvent, i: number) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    addAfter(i)
  }

  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1 p-0 font-bold">{label}</legend>
      {rows.map((value, i) => (
        <input
          key={i}
          ref={(node) => {
            inputs.current[i] = node
          }}
          type="text"
          aria-label={`${label} ${i + 1}`}
          value={value}
          placeholder={i === 0 ? placeholder : undefined}
          onChange={(event) =>
            onChange(
              rows.map((v, j) => (j === i ? event.target.value : v)),
              i,
            )
          }
          onKeyDown={(event) => onKeyDown(event, i)}
          onBlur={() => {
            if (values.length && !value.trim()) onChange(values.filter((_, j) => j !== i))
          }}
          className="min-h-12 w-full border-b-2 border-graphite bg-cream/70 px-2 text-lg placeholder:text-muted"
        />
      ))}
      <button
        type="button"
        className="min-h-11 cursor-pointer self-start underline"
        onClick={() => addAfter(rows.length - 1)}
      >
        {t('entry.addLine')}
      </button>
    </fieldset>
  )
}
