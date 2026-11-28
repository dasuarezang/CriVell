import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { entryName } from '../app/questions/fields'
import { sectionScreen } from '../app/screens'
import { sendPhotoHome } from '../model/operations'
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

function screenOf(sectionId: string) {
  if (sectionId === 'header') return 'name'
  return sectionId === 'summary' ? 'summary' : sectionScreen(sectionId)
}

type Props = { store: ProjectStore; onEdit: (screen: string) => void }

export function SheetEditor({ store, onEdit }: Props) {
  const { t } = useTranslation()
  const { ready, project, update } = useStore(store)
  const [selected, setSelected] = useState<string | null>(null)
  const [photoDraft, setPhotoDraft] = useState<PhotoPosition | null>(null)
  const help = useId()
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
  const change = (recipe: (p: Project) => Project) => update(recipe)
  const movePhotoTo = (to: PhotoPosition, key?: string) =>
    update((p) => movePhoto(p, measure, to), key)
  const shownProject = photoDraft ? movePhoto(project, measure, photoDraft) : preview
  const photoShown =
    shownProject === project ? view.photo : layoutSheet(shownProject, measure).photo

  return (
    <div ref={rootRef} className="flex flex-col gap-3 select-none">
      <p id={help} className="sr-only">
        {t('editor.help')}
      </p>
      <p id={photoHelp} className="sr-only">
        {t('photo.help')}
      </p>
      <p aria-live="assertive" className="sr-only">
        {message}
      </p>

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

      {(current ||
        movable ||
        parallel ||
        warnings.length > 0 ||
        (selected === 'photo' && photo)) && (
        <div className="sticky bottom-0 z-20 flex max-h-[45dvh] flex-col gap-3 overflow-y-auto border-t-2 border-edge bg-cream p-3">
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
          {warnings.includes('photo-covers-text') && (
            <p className="m-0 text-sm">{t('editor.covered')}</p>
          )}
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
