import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design'
import { addEntry, moveEntry, removeEntry } from '../../model/operations'
import type { Section } from '../../model/schema'
import { EntryForm, type Entry } from './EntryForm'
import { entryName, type EntryKind } from './fields'
import type { QuestionProps } from './types'

const LINK = 'min-h-11 cursor-pointer px-2 underline'

function Row({
  id,
  name,
  actions,
  children,
  onGrab,
}: {
  id: string
  name: string
  actions: ReactNode
  children: ReactNode
  onGrab: () => void
}) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id })

  // se ordenan filas cerradas (con una abierta, mucho más alta, no se acierta el destino) y hay que
  // cerrarla antes de que dnd-kit mida
  const grab = (type: 'onKeyDown' | 'onPointerDown', event: SyntheticEvent) => {
    flushSync(onGrab)
    listeners?.[type]?.(event)
  }

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="flex flex-col gap-3 border-b border-edge py-2"
    >
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          onPointerDown={(event) => grab('onPointerDown', event)}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') grab('onKeyDown', event)
          }}
          aria-label={t('entry.move', { name })}
          className="min-h-11 min-w-8 cursor-grab touch-none text-muted"
        >
          ⋮⋮
        </button>
        <span className="min-w-0 flex-1 font-bold break-words">{name}</span>
        {actions}
      </div>
      {children}
    </li>
  )
}

type ListProps = Pick<QuestionProps, 'project' | 'update'> & {
  section: Exclude<Section, { kind: 'summary' }>
}

export function EntryList({ project, section, update }: ListProps) {
  const { t } = useTranslation()
  const kind: EntryKind = section.kind
  const entries = section.entries as Entry[]
  // con una sola entrada se enseña ya abierta
  const [open, setOpen] = useState<string | null>(entries.length === 1 ? entries[0]!.id : null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const nameOf = (entry: Entry, i: number) =>
    entryName(kind, entry) || t('entry.untitled', { n: i + 1 })
  const index = (id: UniqueIdentifier) => entries.findIndex((e) => e.id === id)
  const spoken = (id: UniqueIdentifier) => ({
    name: nameOf(entries[index(id)]!, index(id)),
    position: index(id) + 1,
    total: entries.length,
  })

  const drop = ({ active, over }: DragEndEvent) => {
    if (over) update((p) => moveEntry(p, section.id, index(active.id), index(over.id)))
  }

  const add = () => {
    let created = ''
    update((p) => {
      const result = addEntry(p, section.id)
      created = result.entryId
      return result.project
    })
    setOpen(created)
  }

  return (
    <>
      {entries.length === 0 && <p className="m-0">{t('entry.empty')}</p>}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={drop}
        accessibility={{
          screenReaderInstructions: { draggable: t('drag.instructions') },
          announcements: {
            onDragStart: ({ active }) => t('drag.start', spoken(active.id)),
            onDragOver: ({ active, over }) =>
              over ? t('drag.over', { ...spoken(over.id), name: spoken(active.id).name }) : '',
            onDragEnd: ({ active, over }) =>
              over ? t('drag.end', { ...spoken(over.id), name: spoken(active.id).name }) : '',
            onDragCancel: () => t('drag.cancel'),
          },
        }}
      >
        <SortableContext items={entries} strategy={verticalListSortingStrategy}>
          <ul
            aria-label={section.title.trim() || t(`kind.${section.kind}`)}
            className="m-0 flex list-none flex-col p-0"
          >
            {entries.map((entry, i) => {
              const name = nameOf(entry, i)
              return (
                <Row
                  key={entry.id}
                  id={entry.id}
                  name={name}
                  onGrab={() => setOpen(null)}
                  actions={
                    <>
                      <button
                        type="button"
                        className={LINK}
                        aria-expanded={open === entry.id}
                        aria-label={t(open === entry.id ? 'entry.closeOne' : 'entry.editOne', {
                          name,
                        })}
                        onClick={() => setOpen(open === entry.id ? null : entry.id)}
                      >
                        {t(open === entry.id ? 'entry.close' : 'entry.edit')}
                      </button>
                      <button
                        type="button"
                        className={LINK}
                        aria-label={t('entry.removeOne', { name })}
                        onClick={() => update((p) => removeEntry(p, section.id, entry.id))}
                      >
                        {t('entry.remove')}
                      </button>
                    </>
                  }
                >
                  {open === entry.id && (
                    <EntryForm
                      project={project}
                      update={update}
                      sectionId={section.id}
                      kind={kind}
                      entry={entry}
                    />
                  )}
                </Row>
              )
            })}
          </ul>
        </SortableContext>
      </DndContext>
      <Button variant="secondary" className="self-start" onClick={add}>
        {t('entry.add')}
      </Button>
    </>
  )
}
