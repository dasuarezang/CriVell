import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { OpenButton } from '../../import/OpenButton'
import { setArtStyle } from '../../model/decor'
import { setTemplate } from '../../model/operations'
import { ART_STYLES } from '../../model/schema'
import { SheetThumb } from '../../render/SheetView'
import type { Template as Kind } from '../../render/themes'
import type { QuestionProps } from './types'

const TEMPLATES: Kind[] = ['ats', 'word', 'modern', 'art']

export function Template({ project, update, onFile }: QuestionProps) {
  const { t, i18n } = useTranslation()
  const id = useId()
  // sin nombre todavía no habría nada que comparar: se enseña un CV inventado ya dibujado, para no
  // descargar las letras de las cuatro hojas solo por entrar (se hacen con scripts/thumbs.mjs)
  const own = !!project.header.name.trim()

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
              {own ? (
                <SheetThumb project={{ ...project, template }} />
              ) : (
                <img
                  src={`${import.meta.env.BASE_URL}thumbs/${template}-${i18n.language}.webp`}
                  alt=""
                  width={420}
                  height={594}
                  className="block h-auto w-full"
                />
              )}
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
      {project.template === 'art' && (
        <div role="radiogroup" aria-label={t('template.style')} className="flex flex-col">
          <p aria-hidden="true" className="m-0 font-bold">
            {t('template.style')}
          </p>
          {ART_STYLES.map((style) => (
            <label key={style} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="art-style"
                checked={project.layout.artStyle === style}
                onChange={() => update((p) => setArtStyle(p, style))}
                className="size-5 shrink-0 cursor-pointer accent-ink"
              />
              {t(`template.styles.${style}`)}
            </label>
          ))}
        </div>
      )}
      <p className="m-0 text-sm">{t('template.change')}</p>
      {(project.layout.blocks.some((b) => !b.auto) || project.layout.photo.position) && (
        <p className="m-0 text-sm">{t('template.kept')}</p>
      )}
      {onFile && <OpenButton onFile={onFile} />}
    </>
  )
}
