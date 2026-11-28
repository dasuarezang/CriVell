import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { entryName } from '../app/questions/fields'
import { sectionScreen } from '../app/screens'
import { addPage, addPiece, newImage, newSticker, newText } from '../model/decor'
import { sendPhotoHome } from '../model/operations'
import type { Piece } from '../model/schema'
import { Palette, type Tool } from './Palette'
import { PieceLayer, Surface } from './PieceLayer'
import { PiecePanel } from './PiecePanel'
import { anchorAt, placePiece } from './pieces'
import { TryDialog, WARNING_KEY } from './TryDialog'
import type { PlacedPiece } from '../render/pieces'
import { layoutSheet, withNamePlaceholder } from '../render/layout'
import { measure } from '../render/measure'
import type { PhotoPosition } from '../render/photo'
import { PhotoOverlay, positionOf } from './PhotoOverlay'
import { PhotoPanel } from './PhotoPanel'
import { Button } from '../design'
import type { Project } from '../model/schema'
import { SheetView } from '../render/SheetView'
import type { ProjectStore } from '../store/projectStore'
import { BlockOverlay } from './BlockOverlay'
import { BlockPanel } from './BlockPanel'
import { movePhoto, resetLayout } from './blocks'
import { Guides } from './Guides'
import { inParallel } from './parallel'
import { useDrag } from './useDrag'
import { useTurn } from './useTurn'

function screenOf(sectionId: string) {
  if (sectionId === 'header') return 'name'
  return sectionId === 'summary' ? 'summary' : sectionScreen(sectionId)
}

const MAGNET = 'crivell.magnet'

function savedMagnet() {
  try {
    return localStorage.getItem(MAGNET) !== 'off'
  } catch {
    return true
  }
}

type Props = { store: ProjectStore; onEdit: (screen: string) => void }

export function SheetEditor({ store, onEdit }: Props) {
  const { t } = useTranslation()
  const { ready, project, update } = useStore(store)
  const [selected, setSelected] = useState<string | null>(null)
  const [photoDraft, setPhotoDraft] = useState<PhotoPosition | null>(null)
  const [tool, setTool] = useState<Tool>(null)
  const [magnet, setMagnetState] = useState(savedMagnet)
  const [trying, setTrying] = useState(false)
  const stopTrying = useCallback(() => setTrying(false), [])
  const [full, setFull] = useState(false)
  // la última hoja que se tocó: ahí cae lo nuevo
  const [activePage, setActivePage] = useState(0)
  // a dónde debe ir el foco cuando se vuelva a pintar
  const focusNext = useRef<string | null>(null)
  const turning = useTurn<HTMLDivElement>(`${project.template} ${project.layout.artStyle}`)
  const help = useId()
  const pieceHelp = useId()
  const photoHelp = useId()
  // un solo reparto para saber qué hay, dónde y si algo se tapa
  const view = useMemo(() => layoutSheet(withNamePlaceholder(project, '·'), measure), [project])
  const placed = view.pages.flat()

  const nameOf = (id: string) => {
    const block = placed.find((b) => b.id === id)
    if (!block || block.sectionId === 'header') return t('sheet.header')
    const section = project.sections.find((s) => s.id === block.sectionId)!
    const title = section.title.trim() || t(`kind.${section.kind}`)
    if (!block.entryId || section.kind === 'summary') return title
    const entries = section.entries as { id: string }[]
    const index = entries.findIndex((e) => e.id === block.entryId)
    const entry = entries[index]!
    const own = entryName(section.kind, entry) || t('entry.untitled', { n: index + 1 })
    return `${title}: ${own}`
  }

  const { drag, preview, message, rootRef, onPointerDown, onKeyDown, onBlur } = useDrag(
    project,
    update,
    nameOf,
  )
  // el orden de los controles no cambia mientras se arrastra, o se perdería el foco
  const order = new Map(placed.map((b, i) => [b.id, i]))
  const current = placed.find((b) => b.id === selected)
  const movable = resetLayout(project) !== project
  const { photo, warnings } = view
  const parallel = project.template === 'ats' && inParallel(view.pages)
  /** Falso si el cambio no cabe en el CV: se dice, en vez de no hacer nada. */
  const change = (recipe: (p: Project) => Project, key?: string) => {
    const before = store.getState().project
    let wanted = before
    update((p) => (wanted = recipe(p)), key)
    const refused = wanted !== before && store.getState().project === before
    setFull(refused)
    return !refused
  }
  useEffect(() => {
    const next = focusNext.current
    if (!next) return
    const selector = next === 'palette' ? '[role="toolbar"] button' : `[data-piece-id="${next}"]`
    const target = rootRef.current?.querySelector<HTMLElement>(selector)
    if (!target) return
    focusNext.current = null
    target.focus()
    // las opciones van pegadas abajo: se deja ese hueco para que la pieza se siga viendo,
    // se desplace la página (móvil) o la columna de la hoja (escritorio)
    const tray = rootRef.current?.querySelector<HTMLElement>('[data-testid="tray"]')
    if (next === 'palette' || !tray) return
    target.style.scrollMarginBottom = `${tray.offsetHeight + 16}px`
    target.scrollIntoView?.({ block: 'nearest' })
  })
  const removed = () => {
    focusNext.current = 'palette'
    setSelected(null)
  }
  const touched = (target: EventTarget) => {
    const sheet = (target as Element).closest('[data-page]')
    if (!sheet) return
    const sheets = [...rootRef.current!.querySelectorAll('[data-page]')]
    setActivePage(sheets.indexOf(sheet))
  }
  const setMagnet = (on: boolean) => {
    setMagnetState(on)
    try {
      localStorage.setItem(MAGNET, on ? 'on' : 'off')
    } catch {
      // sin almacenamiento, vuelve a estar puesto
    }
  }

  const chosen = view.pieces.find((p) => p.id === selected)
  const pieceName = (placed: PlacedPiece) => {
    const { piece } = placed
    if (piece.kind === 'sticker') return t(`sticker.${piece.name}`)
    if (piece.kind === 'text') return piece.text.slice(0, 24) || t('palette.text')
    return t(piece.kind === 'image' ? 'piece.image' : 'piece.drawing')
  }

  /** Lo nuevo cae hacia el centro de la última hoja tocada, sin quedar justo encima de lo anterior. */
  const spot = () => {
    const shift = (project.layout.decor.length % 6) * 8
    return { page: Math.min(activePage, view.pages.length - 1), x: 105 + shift, y: 130 + shift }
  }
  const add = (piece: Piece, asset?: { mime: string; data: string }) => {
    if (!change((p) => addPiece(p, { ...piece, anchor: anchorAt(p, piece) }, asset))) return
    focusNext.current = piece.id
    setSelected(piece.id)
  }
  const movePhotoTo = (to: PhotoPosition, key?: string) =>
    update((p) => movePhoto(p, measure, to), key)
  const shownProject = photoDraft ? movePhoto(project, measure, photoDraft) : preview
  const photoShown =
    shownProject === project ? view.photo : layoutSheet(shownProject, measure).photo

  return (
    <div
      ref={rootRef}
      onPointerDownCapture={(event) => touched(event.target)}
      className="flex flex-col gap-3 select-none"
    >
      <p id={help} className="sr-only">
        {t('editor.help')}
      </p>
      <p id={photoHelp} className="sr-only">
        {t('photo.help')}
      </p>
      <p id={pieceHelp} className="sr-only">
        {t('piece.help')}
      </p>
      <p aria-live="assertive" className="sr-only">
        {message}
      </p>

      <div ref={turning} className="origin-left">
        <SheetView
          project={shownProject}
          label={t('sheet.label')}
          overlay={(blocks, page) => (
            <>
              {drag && (
                <Guides
                  guides={drag.to.page === page ? drag.guides : []}
                  ghost={blocks.filter((b) => b.id === drag.id)}
                />
              )}
              {ready &&
                [...blocks]
                  .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
                  .map((block) => (
                    <BlockOverlay
                      key={block.id}
                      block={block}
                      label={t('editor.block', { name: nameOf(block.id) })}
                      describedBy={help}
                      selected={selected === block.id}
                      onSelect={() => setSelected(block.id)}
                      onEdit={() => onEdit(screenOf(block.sectionId))}
                      onPointerDown={onPointerDown}
                      onKeyDown={onKeyDown}
                      onBlur={onBlur}
                    />
                  ))}
              {ready && (
                <PieceLayer
                  page={page}
                  pieces={view.pieces}
                  nameOf={pieceName}
                  selected={selected}
                  onSelect={setSelected}
                  update={change}
                  magnet={magnet}
                  describedBy={pieceHelp}
                  onRemoved={removed}
                />
              )}
              {ready && tool && (
                <Surface page={page} tool={tool} pieces={view.pieces} update={change} />
              )}
              {ready && photoShown?.page === page && (
                <PhotoOverlay
                  photo={photoShown}
                  describedBy={photoHelp}
                  selected={selected === 'photo'}
                  onSelect={() => setSelected('photo')}
                  onEdit={() => onEdit('photo')}
                  onPreview={setPhotoDraft}
                  onMove={movePhotoTo}
                />
              )}
            </>
          )}
        />
      </div>

      {trying && <TryDialog project={project} warnings={warnings} onClose={stopTrying} />}

      {ready && (
        // siempre a mano: la hoja arriba y las piezas abajo
        <div
          data-testid="tray"
          className="sticky bottom-0 z-40 flex max-h-[55dvh] flex-col gap-3 overflow-y-auto border-t-2 border-edge bg-cream p-3"
        >
          <Palette
            busy={!!selected}
            onCategory={() => setSelected(null)}
            project={project}
            update={change}
            tool={tool}
            setTool={(next) => {
              setTool(next)
              if (next) setSelected(null)
            }}
            magnet={magnet}
            setMagnet={setMagnet}
            pageCount={view.pages.length}
            onText={() => add(newText(t('piece.newText'), spot()))}
            onSticker={(name, color) => add(newSticker(name, spot(), color))}
            onImage={(asset) => add(newImage(spot()), asset)}
            onTry={() => setTrying(true)}
            onAddPage={() => {
              if (change(addPage)) setActivePage(view.pages.length)
            }}
          />

          {current && (
            <BlockPanel
              project={project}
              block={current}
              name={nameOf(current.id)}
              update={change}
              onQuestion={() => onEdit(screenOf(current.sectionId))}
              onClose={() => setSelected(null)}
            />
          )}
          {selected === 'photo' && photo && (
            <PhotoPanel
              position={positionOf(photo)}
              moved={!!project.layout.photo.position}
              update={change}
              onMove={movePhotoTo}
              onHome={() => update(sendPhotoHome)}
              onQuestion={() => onEdit('photo')}
              onClose={() => setSelected(null)}
            />
          )}
          {chosen && (
            <PiecePanel
              piece={chosen.piece}
              name={pieceName(chosen)}
              update={change}
              onClose={() => setSelected(null)}
              onRemoved={removed}
              page={chosen.page}
              pages={view.pages.length}
              onPage={(page) => {
                setActivePage(page)
                change((p) => placePiece(p, chosen.id, { page, x: chosen.cx, y: chosen.cy }))
              }}
            />
          )}
          {full && (
            <p role="alert" className="m-0 font-bold">
              {t('editor.full')}
            </p>
          )}
          {warnings.map((warning) => (
            <p key={warning} className="m-0 text-sm">
              {t(WARNING_KEY[warning])}
            </p>
          ))}
          {parallel && <p className="m-0 text-sm">{t('editor.parallel')}</p>}
          {movable && (
            <Button variant="secondary" className="self-start" onClick={() => update(resetLayout)}>
              {t('editor.reset')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
