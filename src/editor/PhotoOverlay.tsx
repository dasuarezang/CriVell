import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PAGE, STEP } from '../render/grid'
import type { PlacedPhoto } from '../render/layout'
import type { PhotoPosition } from '../render/photo'

type Props = {
  photo: PlacedPhoto
  describedBy: string
  selected: boolean
  onSelect: () => void
  onEdit: () => void
  /** Mientras se arrastra; `null` si se cancela. */
  onPreview: (to: PhotoPosition | null) => void
  onMove: (to: PhotoPosition, key?: string) => void
}

const percent = (value: number, whole: number) => `${(value / whole) * 100}%`

export const positionOf = ({ page, x, y, w, rotation }: PlacedPhoto): PhotoPosition => ({
  page,
  x,
  y,
  width: w,
  rotation,
})

export function PhotoOverlay({ photo, selected, ...props }: Props) {
  const { t } = useTranslation()
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  function drag(event: PointerEvent<HTMLElement>, mode: 'move' | 'resize') {
    // con el dedo, hay que elegirla antes: así deslizar la página no la mueve
    if (event.button !== 0 || (event.pointerType === 'touch' && !selected)) return
    event.stopPropagation()
    stop.current?.()
    const sheet = event.currentTarget.closest('[data-page]')!
    const scale = PAGE.width / (sheet.getBoundingClientRect().width || 1)
    const start = { x: event.clientX, y: event.clientY }
    const from = positionOf(photo)
    const id = event.pointerId
    let live: PhotoPosition | null = null

    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== id) return
      const dx = (e.clientX - start.x) * scale
      const dy = (e.clientY - start.y) * scale
      if (!live && Math.hypot(dx, dy) < 1) return
      live =
        mode === 'move'
          ? { ...from, x: from.x + dx, y: from.y + dy }
          : { ...from, width: from.width + dx }
      props.onPreview(live)
    }
    const end = (commit: boolean) => {
      stop.current?.()
      if (commit && live) props.onMove(live)
      props.onPreview(null)
    }
    const up = (e: globalThis.PointerEvent) => e.pointerId === id && end(true)
    const abort = (e: globalThis.PointerEvent) => e.pointerId === id && end(false)
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && end(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', abort)
    window.addEventListener('keydown', key)
    stop.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', abort)
      window.removeEventListener('keydown', key)
      stop.current = null
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const delta = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    }[event.key]
    if (!delta) return
    event.preventDefault()
    const from = positionOf(photo)
    props.onMove({ ...from, x: from.x + delta[0]!, y: from.y + delta[1]! }, 'photo.move')
  }

  return (
    <div
      className="absolute z-10"
      style={{
        left: percent(photo.x, PAGE.width),
        top: percent(photo.y, PAGE.height),
        width: percent(photo.w, PAGE.width),
        height: percent(photo.h, PAGE.height),
        transform: `rotate(${photo.rotation}deg)`,
      }}
    >
      <button
        type="button"
        aria-label={t('editor.block', { name: t('photo.block') })}
        aria-describedby={props.describedBy}
        aria-current={selected ? 'true' : undefined}
        onClick={props.onSelect}
        onDoubleClick={props.onEdit}
        onPointerDown={(event) => drag(event, 'move')}
        onKeyDown={onKeyDown}
        className={`absolute inset-0 size-full cursor-grab border border-transparent hover:border-dashed hover:border-ink/60 aria-[current=true]:border-solid aria-[current=true]:border-ink ${
          selected ? 'touch-none' : 'touch-manipulation'
        }`}
      />
      {selected && (
        <span
          aria-hidden="true"
          data-resize
          onPointerDown={(event) => drag(event, 'resize')}
          className="absolute -right-2 -bottom-2 size-5 cursor-nwse-resize touch-none bg-ink"
        />
      )}
    </div>
  )
}
