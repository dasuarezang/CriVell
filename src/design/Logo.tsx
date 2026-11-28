export function Logo({ tagline }: { tagline?: string }) {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="-2 -2 66 86" aria-hidden="true" className="h-16 w-auto shrink-0 fill-none">
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M0 8Q0 0 8 0L46 0L62 16L62 74Q62 82 54 82L8 82Q0 82 0 74Z"
            fill="#fff"
            className="stroke-ink"
            strokeWidth="2.5"
          />
          <path d="M46 0L46 16L62 16" className="stroke-ink" strokeWidth="2" />
          <path
            d="M42 30C20 22 12 44 24 56C32 64 42 60 46 54"
            className="stroke-ink"
            strokeWidth="4.5"
          />
          <path d="M10 66H40M10 74H30" stroke="#9aa9c9" strokeWidth="2" />
        </g>
      </svg>
      <div>
        <h1 className="relative isolate m-0 w-max font-hand text-5xl leading-none text-ink">
          CriVell
          <svg
            viewBox="0 0 150 22"
            aria-hidden="true"
            preserveAspectRatio="none"
            className="absolute -bottom-2 left-0 -z-10 h-6 w-full fill-none"
          >
            <path
              d="M4 9Q70 14 146 7"
              className="stroke-highlight"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <path d="M5 19Q72 22 144 17" stroke="#7a7a7a" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </h1>
        {tagline && <p className="m-0 mt-2 font-hand text-xl leading-none">{tagline}</p>}
      </div>
    </div>
  )
}
