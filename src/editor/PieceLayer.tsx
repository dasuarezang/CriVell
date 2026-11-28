import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { addPiece, newSticker, newStroke, removePiece, updatePiece } from '../model/decor'
import type { Project } from '../model/schema'
import { PAGE } from '../render/grid'
import type { PlacedPiece } from '../render/pieces'
import type { Tool } from './Palette'
import { anchorAt, pieceAt, placePiece, snapPiece } from './pieces'
import { resized, sizeOf } from './size'

const percent = (value: number, whole: number) => `${(value / whole) * 100}%`

type Update = (recipe: (p: Project) => Project, key?: string) => void

/** Milímetros de la hoja bajo el puntero. */
function at(event: PointerEvent, page: number) {
  const box = (event.currentTarget as HTMLElement).closest('[data-page]')?.getBoundingClientRect()
  const rect = box?.width ? box : (event.currentTarget as HTMLElement).getBoundingClientRect()
  const scale = PAGE.width / (rect.width || PAGE.width)
  return { page, x: (event.clientX - rect.left) * scale, y: (event.clientY - rect.top) * scale }
}

type Props = {
  page: number
  pieces: PlacedPiece[]
  nameOf: (piece: PlacedPiece) => string
  selected: string | null
  onSelect: (id: string | null) => void
  update: Update
  magnet: boolean
  describedBy: string
  onRemoved: () => void
}

/** Los mandos de cada pieza suelta: elegir, arrastrar y teclado. */
export function PieceLayer({ page, pieces, update, magnet, ...props }: Props) {
  const { t } = useTranslation()
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null)

  const down = (event: PointerEvent, piece: PlacedPiece) => {
    // con el dedo, hay que elegirla antes: así deslizar la página no la mueve
    if (event.button !== 0 || (event.pointerType === 'touch' && props.selected !== piece.id)) return
    props.onSelect(piece.id)
    const point = at(event, page)
    drag.current = { id: piece.id, dx: piece.cx - point.x, dy: piece.cy - point.y, moved: false }
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  }

  const move = (event: PointerEvent, piece: PlacedPiece) => {
    const held = drag.current
    if (!held || held.id !== piece.id) return
    const point = at(event, page)
    let [x, y] = [point.x + held.dx, point.y + held.dy]
    if (!held.moved && Math.hypot(x - piece.cx, y - piece.cy) < 1) return
    held.moved = true
    if (magnet) ({ x, y } = snapPiece(x, y, piece.w))
    // un arrastre entero es un solo paso de deshacer
    update((p) => updatePiece(p, piece.id, { page, x, y, anchor: null }), `piece.${piece.id}.drag`)
  }

  const up = (piece: PlacedPiece) => {
    const held = drag.current
    drag.current = null
    if (!held?.moved) return
    update((p) => {
      const stored = p.layout.decor.find((d) => d.id === piece.id)
      return stored ? placePiece(p, piece.id, stored) : p
    }, `piece.${piece.id}.drag`)
  }

  const key = (event: KeyboardEvent, placed: PlacedPiece) => {
    const { piece, cx, cy } = placed
    const step = event.shiftKey ? 10 : 2
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const turn = { r: 5, R: -5 }[event.key]
    const grow = { '+': 1, '=': 1, '-': -1 }[event.key]
    const to = moves[event.key]
    if (to)
      update(
        (p) => placePiece(p, piece.id, { page, x: cx + to[0], y: cy + to[1] }),
        `piece.${piece.id}.key`,
      )
    else if (turn)
      update(
        (p) =>
          updatePiece(p, piece.id, {
            rotation: ((((piece.rotation + turn + 180) % 360) + 360) % 360) - 180,
          }),
        `piece.${piece.id}.turn`,
      )
    else if (grow)
      update(
        (p) =>
          updatePiece(p, piece.id, resized(piece, sizeOf(piece).value + grow * sizeOf(piece).step)),
        `piece.${piece.id}.size`,
      )
    else if (event.key === 'Delete' || event.key === 'Backspace') {
      update((p) => removePiece(p, piece.id))
      props.onRemoved()
    } else if (event.key === 'Escape') props.onSelect(null)
    else return
    event.preventDefault()
  }

  return pieces
    .filter((piece) => piece.page === page)
    .map((piece) => {
      const chosen = props.selected === piece.id
      // un dibujo sin elegir solo se toca en su línea: su recuadro taparía media hoja
      const line = !chosen && piece.piece.kind === 'stroke' ? piece.piece : null
      return (
        <button
          key={piece.id}
          type="button"
          data-piece-id={piece.id}
          aria-label={t('piece.control', { name: props.nameOf(piece) })}
          aria-describedby={props.describedBy}
          aria-current={chosen ? 'true' : undefined}
          onClick={() => props.onSelect(piece.id)}
          onKeyDown={(event) => key(event, piece)}
          onPointerDown={(event) => down(event, piece)}
          onPointerMove={(event) => move(event, piece)}
          onPointerUp={() => up(piece)}
          onPointerCancel={() => up(piece)}
          style={{
            left: percent(piece.cx - piece.w / 2, PAGE.width),
            top: percent(piece.cy - piece.h / 2, PAGE.height),
            width: percent(piece.w, PAGE.width),
            height: percent(piece.h, PAGE.height),
            transform: `rotate(${piece.rotation}deg)`,
          }}
          className={`absolute z-20 cursor-grab border border-transparent aria-[current=true]:border-solid aria-[current=true]:border-ink ${
            chosen ? 'touch-none' : 'touch-manipulation'
          } ${line ? 'pointer-events-none' : 'hover:border-dashed hover:border-ink/60'}`}
        >
          {line && (
            <svg
              aria-hidden="true"
              viewBox={`${-piece.w / 2} ${-piece.h / 2} ${piece.w} ${piece.h}`}
              preserveAspectRatio="none"
              className="size-full overflow-visible"
            >
              <polyline
                points={[...line.points, ...line.points.slice(-2)]
                  .map((v) => v * line.scale)
                  .join(' ')}
                fill="none"
                stroke="transparent"
                strokeWidth={Math.max(6, line.width * line.scale)}
                strokeLinecap="round"
                pointerEvents="stroke"
              />
            </svg>
          )}
        </button>
      )
    })
}

type SurfaceProps = {
  page: number
  tool: NonNullable<Tool>
  pieces: PlacedPiece[]
  update: Update
}

/** Mientras se dibuja, se borra o se estampa, la hoja entera recoge el dedo o el ratón. */
export function Surface({ page, tool, pieces, update }: SurfaceProps) {
  const [points, setPoints] = useState<number[]>([])
  const path = useRef<number[] | null>(null)
  const erasing = useRef(false)
  // un solo dedo: un segundo toque (o la palma) no cuenta
  const finger = useRef<number | null>(null)

  const erase = (point: { page: number; x: number; y: number }) => {
    const id = pieceAt(pieces, point)
    if (id) update((p) => removePiece(p, id))
  }

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || (finger.current ?? event.pointerId) !== event.pointerId) return
    event.preventDefault()
    finger.current = event.pointerId
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    const point = at(event, page)
    if (tool.kind === 'erase') {
      erasing.current = true
      erase(point)
    } else if (tool.kind === 'stamp') {
      update((p) => {
        const sticker = newSticker(tool.name, point, tool.color)
        return addPiece(p, { ...sticker, anchor: anchorAt(p, point) })
      })
    } else {
      path.current = [point.x, point.y]
      setPoints(path.current)
    }
  }

  const move = (event: PointerEvent) => {
    if (finger.current !== event.pointerId) return
    const point = at(event, page)
    if (erasing.current) return erase(point)
    const line = path.current
    if (!line) return
    const [x, y] = [line[line.length - 2]!, line[line.length - 1]!]
    // puntos separados al menos 0,8 mm: el trazo pesa poco y se ve igual
    if (Math.hypot(point.x - x, point.y - y) < 0.8 || line.length >= 3998) return
    path.current = [...line, point.x, point.y]
    setPoints(path.current)
  }

  const up = (event: PointerEvent, keep = true) => {
    if (finger.current !== event.pointerId) return
    finger.current = null
    erasing.current = false
    const line = keep ? path.current : null
    path.current = null
    setPoints([])
    if (!line || tool.kind === 'erase' || tool.kind === 'stamp') return
    const stroke = newStroke(tool.kind, tool.color, tool.width, line, page)
    update((p) => addPiece(p, { ...stroke, anchor: anchorAt(p, stroke) }))
  }

  return (
    <div
      data-testid={`surface-${page}`}
      aria-hidden="true"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(event) => up(event, false)}
      className="absolute inset-0 z-30 cursor-crosshair touch-none"
    >
      {points.length > 0 && tool.kind !== 'erase' && tool.kind !== 'stamp' && (
        <svg viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} className="size-full">
          <polyline
            points={points.join(' ')}
            fill="none"
            stroke={tool.color}
            strokeWidth={tool.width}
            strokeOpacity={tool.kind === 'marker' ? 0.4 : 1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  )
}
