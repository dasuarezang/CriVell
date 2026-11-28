type PencilCheckProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export function PencilCheck({ checked, onChange, label }: PencilCheckProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <span className="relative size-6 shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="absolute inset-0 m-0 cursor-pointer appearance-none rounded-xs border-2 border-graphite"
        />
        <svg
          viewBox="0 0 28 28"
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -right-1.5 size-8 fill-none stroke-ink stroke-[3.5]"
        >
          <path
            className="pencil-stroke"
            d="M6 15Q10 18 12 22Q16 11 24 5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span>{label}</span>
    </label>
  )
}
