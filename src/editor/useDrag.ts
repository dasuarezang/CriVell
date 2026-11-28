import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { COLUMNS, type Project } from '../model/schema'
import { columnX, GUTTER, PAGE, spanWidth, STEP } from '../render/grid'
import type { Placed } from '../render/layout'
import { measure } from '../render/measure'
import { moveBlock } from './blocks'
import { placedBlocks } from './placed'
import { snap, type Guide } from './snap'

export type Spot = { page: number; col: number; span: number; y: number }
export type Drag = { id: string; to: Spot; guides: Guide[]; by: 'pointer' | 'keyboard' }
export type Mode = 'move' | 'left' | 'right'

const MIN_SPAN = 3
/** Píxeles que hay que mover el puntero para que sea arrastrar y no pulsar. */
const SLOP = 5
const EDGE = 48
const PITCH = spanWidth(1) + GUTTER

/** Dónde empieza el bloque: si está repartido, en su primera parte, no en la que se toca. */
function startOf(project: Project, block: Placed): Spot {
  const { page, col, span, y } = placedBlocks(project).find((b) => b.id === block.id) ?? block
  return { page, col, span, y }
}

/** Dónde está el puntero: en qué hoja y a cuántos milímetros de su esquina. */
function locate(root: HTMLElement, x: number, y: number) {
  const sheets = [...root.querySelectorAll<HTMLElement>('[data-page]')].map((s) =>
    s.getBoundingClientRect(),
  )
  let page = sheets.findIndex((s) => y < s.bottom)
  if (page === -1) page = sheets.length
  const rect = sheets[page] ?? sheets.at(-1)!
  // por debajo de la última se empieza una hoja nueva
  const top = sheets[page] ? rect.top : rect.bottom
  const scale = PAGE.width / (rect.width || 1)
  return { page, x: (x - rect.left) * scale, y: (y - top) * scale }
}

/** Cerca del borde de la ventana o de la columna, se desplaza. */
function scrollNear(root: HTMLElement, y: number) {
  const box = root.parentElement
  const inner = box && box.scrollHeight > box.clientHeight ? box : null
  const rect = inner?.getBoundingClientRect()
  const top = Math.max(0, rect?.top ?? 0)
  const bottom = Math.min(window.innerHeight, rect?.bottom ?? window.innerHeight)
  const by = y > bottom - EDGE ? 14 : y < top + EDGE ? -14 : 0
  if (by) (inner ?? window).scrollBy?.(0, by)
}

export function useDrag(
  project: Project,
  update: (recipe: (p: Project) => Project) => void,
  nameOf: (id: string) => string,
) {
  const { t } = useTranslation()
  const [drag, setDrag] = useState<Drag | null>(null)
  const [message, setMessage] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const stop = useRef<(() => void) | null>(null)
  // al soltar o mover, el bloque puede cambiar de sitio en la página y perder el foco
  const refocus = useRef<string | null>(null)

  useEffect(() => () => stop.current?.(), [])
  useEffect(() => {
    const id = refocus.current
    if (!id) return
    rootRef.current?.querySelector<HTMLElement>(`[data-block="${id}"]`)?.focus()
    if (!drag) refocus.current = null
  }, [drag, project])

  const apply = (to: Drag) => moveBlock(project, measure, to.id, to.to)
  const preview = drag ? apply(drag) : project
  const shownAt = (next: Drag) => placedBlocks(apply(next)).find((b) => b.id === next.id)

  const describe = (next: Drag) => {
    const at = shownAt(next)
    if (!at) return ''
    return t('editor.at', {
      col: at.col + 1,
      span: at.span,
      y: Math.round(at.y),
      page: at.page + 1,
    })
  }

  const drop = (done: Drag) => {
    update((p) => moveBlock(p, measure, done.id, done.to))
    setDrag(null)
    setMessage(t('editor.dropped'))
  }

  const cancel = () => {
    stop.current?.()
    setDrag(null)
    setMessage(t('editor.cancelled'))
  }

  function onPointerDown(event: ReactPointerEvent, block: Placed, mode: Mode) {
    if (event.button !== 0 || !rootRef.current) return
    stop.current?.()
    if (drag) cancel()
    const { id } = block
    const begin = startOf(project, block)
    // la continuación en otra hoja no se arrastra: llevaría hasta allí el principio
    if (mode === 'move' && (begin.page !== block.page || Math.abs(begin.y - block.y) > 0.01)) return
    const sheet = rootRef.current
    const start = { x: event.clientX, y: event.clientY }
    const grab = locate(sheet, start.x, start.y)
    const offset = { x: grab.x - block.x, y: grab.y - block.y }
    const others = placedBlocks(project).filter((b) => b.id !== id)
    let live: Drag | null = null

    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      if (!live && Math.hypot(e.clientX - start.x, e.clientY - start.y) < SLOP) return
      scrollNear(sheet, e.clientY)
      const at = locate(sheet, e.clientX, e.clientY)
      let to = { ...begin }
      let guides: Guide[] = []
      if (mode === 'move') {
        const snapped = snap(
          { x: at.x - offset.x, y: at.y - offset.y },
          block.span,
          others.filter((b) => b.page === at.page),
        )
        to = { ...to, page: at.page, col: snapped.col, y: snapped.y }
        guides = snapped.guides
      } else if (mode === 'right') {
        const last = Math.round((at.x - columnX(0) - spanWidth(1)) / PITCH)
        to.span = Math.min(COLUMNS - to.col, Math.max(MIN_SPAN, last + 1 - to.col))
      } else {
        const end = to.col + to.span
        const first = Math.round((at.x - columnX(0)) / PITCH)
        to.col = Math.min(end - MIN_SPAN, Math.max(0, first))
        to.span = end - to.col
      }
      live = { id, to, guides, by: 'pointer' }
      setDrag(live)
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      stop.current?.()
      if (live) drop(live)
    }
    const abort = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      if (live) cancel()
      else stop.current?.()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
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

  /** Avanza pasos hasta que el bloque se vea en otro sitio: así adelanta a otro de una pulsación. */
  function stepVertically(from: Drag, direction: 1 | -1): Drag {
    const before = shownAt(from)
    if (!before) return from
    let { page, y } = from.to
    for (let i = 0; i < PAGE.height / STEP; i += 1) {
      y += direction * STEP
      if (y < PAGE.margin) {
        if (page === 0) break
        page -= 1
        y = PAGE.height - PAGE.margin - STEP
      } else if (y > PAGE.height - PAGE.margin) {
        page += 1
        y = PAGE.margin
      }
      const next = { ...from, to: { ...from.to, page, y } }
      const after = shownAt(next)
      if (after && (after.page !== before.page || Math.abs(after.y - before.y) > 0.5)) return next
    }
    return from
  }

  function onKeyDown(event: ReactKeyboardEvent, block: Placed) {
    const press = event.key === 'Enter' || event.key === ' '
    if (drag?.id !== block.id || drag.by !== 'keyboard') {
      if (!press) return
      event.preventDefault()
      refocus.current = block.id
      setDrag({ id: block.id, to: startOf(project, block), guides: [], by: 'keyboard' })
      setMessage(t('editor.grabbed', { name: nameOf(block.id) }))
      return
    }
    if (press) {
      event.preventDefault()
      refocus.current = block.id
      return drop(drag)
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      refocus.current = block.id
      return cancel()
    }
    if (!event.key.startsWith('Arrow')) return
    event.preventDefault()

    const to = { ...drag.to }
    let next: Drag = { ...drag, to }
    const side = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (event.shiftKey && side) {
      to.span = Math.min(COLUMNS, Math.max(MIN_SPAN, to.span + side))
      to.col = Math.min(to.col, COLUMNS - to.span)
    } else if (side) {
      to.col = Math.min(COLUMNS - to.span, Math.max(0, to.col + side))
    } else {
      next = stepVertically(drag, event.key === 'ArrowUp' ? -1 : 1)
    }
    refocus.current = block.id
    setDrag(next)
    setMessage(describe(next))
  }

  /** Si el foco se va a otro control, se suelta sin cambiar nada. */
  const onBlur = (next: EventTarget | null) => {
    if (drag?.by !== 'keyboard' || !next) return
    refocus.current = null
    cancel()
  }

  return { drag, preview, message, rootRef, onPointerDown, onKeyDown, onBlur }
}
