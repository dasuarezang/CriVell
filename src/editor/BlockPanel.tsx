import { useTranslation } from 'react-i18next'
import { entryName } from '../app/questions/fields'
import { Button, PencilCheck } from '../design'
import { setSectionVisible } from '../model/operations'
import type { Block, Project } from '../model/schema'
import type { Placed } from '../render/layout'
import { measure } from '../render/measure'
import { themeOf } from '../render/themes'
import { attachEntry, detachEntry, setBlockStyle } from './blocks'

/** Colores que se leen bien sobre la hoja (contraste AA). */
export const ACCENTS = [
  { name: 'none', value: null },
  { name: 'blue', value: '#2b4c9b' },
  { name: 'green', value: '#1f6f4a' },
  { name: 'brick', value: '#9a3324' },
  { name: 'teal', value: '#0f6674' },
] as const

const PLAIN: Block['style'] = { frame: false, titleAlign: 'left', accent: null }
const LINK = 'min-h-11 cursor-pointer self-start underline'

type Props = {
  project: Project
  block: Placed
  name: string
  update: (recipe: (p: Project) => Project) => void
  onQuestion: () => void
  onClose: () => void
}

export function BlockPanel({ project, block, name, update, onQuestion, onClose }: Props) {
  const { t } = useTranslation()
  const { id, sectionId, entryId } = block
  const style = project.layout.blocks.find((b) => b.id === id)?.style ?? PLAIN
  const change = (patch: Partial<Block['style']>) =>
    update((p) => setBlockStyle(p, measure, id, patch))
  const section = project.sections.find((s) => s.id === sectionId)
  const kind = section && section.kind !== 'summary' ? section.kind : undefined
  const entries =
    section && section.kind !== 'summary' && !entryId
      ? section.entries.filter(
          (e) =>
            !project.layout.blocks.some((b) => b.sectionId === sectionId && b.entryId === e.id),
        )
      : []

  return (
    <section aria-label={t('editor.panel', { name })} className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 font-hand text-2xl leading-tight break-words text-night">{name}</p>
        <button type="button" className={LINK} aria-label={t('editor.close')} onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="flex flex-wrap gap-x-6">
        <PencilCheck
          label={t('editor.frame')}
          checked={style.frame}
          onChange={(frame) => change({ frame })}
        />
        {!entryId && (
          <PencilCheck
            label={t('editor.center')}
            checked={style.titleAlign === 'center'}
            onChange={(centred) => change({ titleAlign: centred ? 'center' : 'left' })}
          />
        )}
      </div>

      {!entryId && (
        <div role="group" aria-label={t('editor.accent')} className="flex flex-wrap gap-2">
          {ACCENTS.map((accent) => (
            <button
              key={accent.name}
              type="button"
              aria-pressed={style.accent === accent.value}
              onClick={() => change({ accent: accent.value })}
              className="flex min-h-11 cursor-pointer items-center gap-2 border-b-4 border-transparent px-1 aria-pressed:border-ink aria-pressed:font-bold"
            >
              <span
                aria-hidden="true"
                className="size-5 border border-graphite"
                style={{ background: accent.value ?? themeOf(project.template).accent }}
              />
              {/* en la clásica el color de partida es el negro; en las demás, el suyo */}
              {t(
                `editor.colors.${accent.value === null && project.template !== 'ats' ? 'own' : accent.name}`,
              )}
            </button>
          ))}
        </div>
      )}

      {entries.map((entry, i) => {
        if (detachEntry(project, measure, sectionId, entry.id) === project) return null
        const entryLabel = entryName(kind!, entry) || t('entry.untitled', { n: i + 1 })
        return (
          <button
            key={entry.id}
            type="button"
            className={LINK}
            onClick={() => {
              update((p) => detachEntry(p, measure, sectionId, entry.id))
              onClose()
            }}
          >
            {t('editor.out', { name: entryLabel })}
          </button>
        )
      })}

      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={onQuestion}>
          {t('editor.question')}
        </Button>
        {entryId && (
          <Button
            variant="secondary"
            onClick={() => {
              update((p) => attachEntry(p, sectionId, entryId))
              onClose()
            }}
          >
            {t('editor.back')}
          </Button>
        )}
        {section && !entryId && (
          <Button
            variant="secondary"
            onClick={() => {
              update((p) => setSectionVisible(p, sectionId, false))
              onClose()
            }}
          >
            {t('editor.hide')}
          </Button>
        )}
      </div>
    </section>
  )
}
