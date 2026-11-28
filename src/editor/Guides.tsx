import { COLUMNS } from '../model/schema'
import { columnX, PAGE, spanWidth } from '../render/grid'
import type { Placed } from '../render/layout'
import type { Guide } from './snap'

const range = Array.from({ length: COLUMNS }, (_, i) => i)

/** Columnas, márgenes, centro, líneas de alineación y hueco donde caerá el bloque. */
export function Guides({ guides, ghost }: { guides: Guide[]; ghost: Placed[] }) {
  return (
    <svg
      viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full fill-none"
    >
      {range.map((col) => (
        <rect
          key={col}
          x={columnX(col)}
          y={0}
          width={spanWidth(1)}
          height={PAGE.height}
          className="fill-ink/5"
        />
      ))}
      <rect
        x={PAGE.margin}
        y={PAGE.margin}
        width={PAGE.width - 2 * PAGE.margin}
        height={PAGE.height - 2 * PAGE.margin}
        className="stroke-ink/40"
        strokeWidth={0.3}
        strokeDasharray="2 2"
      />
      <path
        d={`M${PAGE.width / 2} 0V${PAGE.height}M0 ${PAGE.height / 2}H${PAGE.width}`}
        className="stroke-ink/30"
        strokeWidth={0.2}
        strokeDasharray="1 2"
      />
      {ghost.map((b) => (
        <rect
          key={b.y}
          data-ghost
          x={b.x}
          y={b.y}
          width={b.w}
          height={b.h}
          className="fill-highlight/30 stroke-ink"
          strokeWidth={0.5}
        />
      ))}
      {guides.map((g) => (
        <line
          key={`${g.axis}${g.at}`}
          data-guide={g.axis}
          x1={g.axis === 'x' ? g.at : 0}
          x2={g.axis === 'x' ? g.at : PAGE.width}
          y1={g.axis === 'y' ? g.at : 0}
          y2={g.axis === 'y' ? g.at : PAGE.height}
          className="stroke-red"
          strokeWidth={0.4}
        />
      ))}
    </svg>
  )
}
