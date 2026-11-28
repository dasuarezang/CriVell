/**
 * Dibujos propios de CriVell, a línea como el resto de la web: un lápiz y un osito marinero.
 * Son adorno: no dicen nada que haya que leer.
 */
const LINE = {
  stroke: '#1f2a44',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function Pencil() {
  return (
    <g {...LINE}>
      <g transform="rotate(14 40 52)">
        <path d="M28 22h24v52H28z" fill="#ffe45c" />
        <path d="M36 22v52M44 22v52" fill="none" strokeWidth="1.2" />
        <path d="M28 22v-8q0-5 5-5h14q5 0 5 5v8z" fill="#f4a6b8" />
        <path d="M28 20h24M28 25h24" fill="none" />
        <path d="M28 74l12 19 12-19z" fill="#f1ddb8" />
        <path d="M36 87l4 6 4-6z" fill="#1f2a44" />
        <path d="M34 44v3M46 44v3M35 55q5 4 10 0" fill="none" />
      </g>
    </g>
  )
}

function Bear() {
  return (
    <g {...LINE}>
      <circle cx="21" cy="34" r="9" fill="#c8995f" />
      <circle cx="59" cy="34" r="9" fill="#c8995f" />
      <circle cx="40" cy="47" r="23" fill="#d9ac72" />
      <path d="M18 31q22-24 44 0-22-8-44 0z" fill="#fffdf7" />
      <path d="M17 31q23-9 46 0v5q-23-8-46 0z" fill="#2b4c9b" />
      <ellipse cx="40" cy="55" rx="11" ry="9" fill="#f1ddb8" />
      <path d="M36 51h8l-4 4zM40 55v4M35 60q5 3 10 0" fill="#1f2a44" strokeWidth="1.6" />
      <path d="M32 44v1M48 44v1" fill="none" strokeWidth="3.4" />
      <path d="M20 94q2-24 20-24t20 24z" fill="#fffdf7" />
      <path d="M28 73l12 15 12-15 6 4-8 11H30l-8-11z" fill="#2b4c9b" />
      <path d="M37 85l-3 8M43 85l3 8" fill="none" />
    </g>
  )
}

export function Mascot({ name, className }: { name: 'pencil' | 'bear'; className?: string }) {
  return (
    <svg aria-hidden="true" data-mascot={name} viewBox="0 0 80 100" className={className}>
      {name === 'pencil' ? <Pencil /> : <Bear />}
    </svg>
  )
}
