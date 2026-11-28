import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { OpenButton } from '../../import/OpenButton'
import { setTemplate } from '../../model/operations'
import { SheetThumb } from '../../render/SheetView'
import type { Template as Kind } from '../../render/themes'
import { sampleCv } from './sampleCv'
import type { QuestionProps } from './types'

const TEMPLATES: Kind[] = ['ats', 'word', 'modern', 'art']

export function Template({ project, update, onFile }: QuestionProps) {
  const { t } = useTranslation()
  const id = useId()
  // sin nombre todavía no habría nada que comparar: se enseña un CV inventado
  const shown = project.header.name.trim() ? project : sampleCv(project, t)

  return (
    <>
      <div role="radiogroup" aria-label={t('screen.template')} className="grid grid-cols-2 gap-4">
        {TEMPLATES.map((template) => (
          <label key={template} className="flex cursor-pointer flex-col gap-2">
            <span
              data-thumb
              aria-hidden="true"
              className={`pointer-events-none block border-2 shadow-sheet ${
                project.template === template ? 'border-ink' : 'border-transparent'
              }`}
            >
              <SheetThumb project={{ ...shown, template }} />
            </span>
            <span className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name="template"
                value={template}
                checked={project.template === template}
                onChange={() => update((p) => setTemplate(p, template))}
                aria-labelledby={`${id}-${template}`}
                aria-describedby={`${id}-${template}-hint`}
                className="size-5 shrink-0 cursor-pointer accent-ink"
              />
              <span id={`${id}-${template}`} className="font-bold">
                {t(`template.${template}.name`)}
              </span>
            </span>
            <span id={`${id}-${template}-hint`} className="text-sm">
              {t(`template.${template}.hint`)}
            </span>
          </label>
        ))}
      </div>
      <p className="m-0 text-sm">{t('template.change')}</p>
      {(project.layout.blocks.some((b) => !b.auto) || project.layout.photo.position) && (
        <p className="m-0 text-sm">{t('template.kept')}</p>
      )}
      {onFile && <OpenButton onFile={onFile} />}
    </>
  )
}
