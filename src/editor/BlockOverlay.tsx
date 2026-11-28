import type { KeyboardEvent, PointerEvent } from 'react'
import { PAGE } from '../render/grid'
import type { Placed } from '../render/layout'
import type { Mode } from './useDrag'

type Props = {
  block: Placed
  label: string
  describedBy: string
  selected: boolean
  onSelect: () => void
  onEdit: () => void
  onPointerDown: (event: PointerEvent, block: Placed, mode: Mode) => void
  onKeyDown: (event: KeyboardEvent, block: Placed) => void
  onBlur: (next: EventTarget | null) => void
}

const percent = (value: number, whole: number) => `${(value / whole) * 100}%`

export function BlockOverlay({ block, selected, ...props }: Props) {
  const edge = (side: 'left' | 'right') => (
    <span
      aria-hidden="true"
      data-edge={side}
      onPointerDown={(event) => props.onPointerDown(event, block, side)}
      className={`absolute inset-y-0 z-10 w-3 cursor-ew-resize touch-none ${
        side === 'left' ? '-left-1.5' : '-right-1.5'
      }`}
    >
      <span className="absolute inset-y-0 left-1 w-1 bg-ink" />
    </span>
  )

  return (
    <div
      className={`absolute ${selected ? 'z-10' : ''}`}
      style={{
        left: percent(block.x, PAGE.width),
        top: percent(block.y, PAGE.height),
        width: percent(block.w, PAGE.width),
        height: percent(block.h, PAGE.height),
      }}
    >
      <button
        type="button"
        data-block={block.id}
        aria-label={props.label}
        aria-describedby={props.describedBy}
        aria-current={selected ? 'true' : undefined}
        onClick={props.onSelect}
        onDoubleClick={props.onEdit}
        // con el dedo, tocar el bloque desplaza la página: se arrastra desde el asa
        onPointerDown={(event) => {
          if (event.pointerType !== 'touch') props.onPointerDown(event, block, 'move')
        }}
        onKeyDown={(event) => props.onKeyDown(event, block)}
        onBlur={(event) => props.onBlur(event.relatedTarget)}
        className="absolute inset-0 size-full cursor-grab touch-manipulation border border-transparent hover:border-dashed hover:border-ink/60 aria-[current=true]:border-solid aria-[current=true]:border-ink"
      />
      {selected && (
        <>
          {edge('left')}
          {edge('right')}
          <span
            aria-hidden="true"
            data-handle
            onPointerDown={(event) => props.onPointerDown(event, block, 'move')}
            className="absolute right-2 bottom-full z-10 hidden any-pointer-coarse:flex size-11 cursor-grab touch-none items-center justify-center bg-ink text-xl text-cream"
          >
            ✥
          </span>
        </>
      )}
    </div>
  )
}
