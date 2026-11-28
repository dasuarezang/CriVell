export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="-2 -2 66 86" aria-hidden="true" className="h-9 w-auto shrink-0 fill-none">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M0 8Q0 0 8 0L46 0L62 16L62 74Q62 82 54 82L8 82Q0 82 0 74Z"
            className="fill-sheet stroke-ink"
            strokeWidth="3.5"
          />
          <path
            d="M42 30C20 22 12 44 24 56C32 64 42 60 46 54"
            className="stroke-ink"
            strokeWidth="6"
          />
        </g>
      </svg>
      {/* ancho fijo: que la cabecera no cambie de alto cuando llega la letra */}
      <h1 className="m-0 w-20 font-hand text-4xl leading-none whitespace-nowrap text-ink">
        CriVell
      </h1>
    </div>
  )
}
