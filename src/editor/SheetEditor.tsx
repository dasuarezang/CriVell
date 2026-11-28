import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { entryName } from '../app/questions/fields'
import { sectionScreen } from '../app/screens'
import { Button } from '../design'
import type { Project } from '../model/schema'
import { SheetView } from '../render/SheetView'
import type { ProjectStore } from '../store/projectStore'
import { BlockOverlay } from './BlockOverlay'
import { BlockPanel } from './BlockPanel'
import { resetLayout } from './blocks'
import { Guides } from './Guides'
import { inParallel } from './parallel'
import { placedBlocks } from './placed'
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
  const help = useId()
  const placed = placedBlocks(project)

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
  const parallel = inParallel(
    [...new Set(placed.map((b) => b.page))].map((page) => placed.filter((b) => b.page === page)),
  )
  const change = (recipe: (p: Project) => Project) => update(recipe)

  return (
    <div ref={rootRef} className="flex flex-col gap-3 select-none">
      <p id={help} className="sr-only">
        {t('editor.help')}
      </p>
      <p aria-live="assertive" className="sr-only">
        {message}
      </p>

      <SheetView
        project={preview}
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
          </>
        )}
      />

      {(current || movable || parallel) && (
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
