import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design'
import { Mascot } from '../../design/Mascot'
import { downloadBackup, downloadDocx, downloadPdf, downloadTex } from '../../export/download'
import { DownloadButton } from '../../export/DownloadButton'
import { OverleafButton } from '../../export/OverleafButton'
import { texMissing } from '../../export/tex'
import { onlyVisible } from '../../export/visible'
import { layoutSheet } from '../../render/layout'
import { measure } from '../../render/measure'
import { missingChars } from '../../render/missing'
import type { QuestionProps } from './types'

const PURPOSES = ['mine', 'company'] as const
type Purpose = (typeof PURPOSES)[number]

export function Download({ project }: QuestionProps) {
  const { t } = useTranslation()
  const [purpose, setPurpose] = useState<Purpose>('mine')
  const [include, setInclude] = useState(true)
  const pages = layoutSheet(project, measure).pages.length
  const missing = missingChars(project)
  const decorated = project.layout.decor.length > 0 || project.layout.background.kind !== 'template'
  const lost = project.template === 'ats' ? texMissing(project) : []
  const mine = purpose === 'mine'
  const data = !include ? null : mine ? project : onlyVisible(project)
  const note = mine ? (include ? 'mineAll' : 'mineWithout') : include ? 'companyWith' : null
  // lo que se elige vale igual para todos los formatos
  const options = { data, editable: mine && include }

  const choose = (next: Purpose) => {
    setPurpose(next)
    // cada opción empieza con lo más seguro para ella
    setInclude(next === 'mine')
  }

  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <p className="m-0">{t('download.pages', { count: pages })}</p>
        <Mascot name="bear" className="h-24 shrink-0" />
      </div>
      {project.template === 'word' && pages > 1 && (
        <p className="m-0 text-sm">{t('download.onePage')}</p>
      )}
      {missing.length > 0 && (
        <p role="alert" className="m-0">
          {t('download.missing', { signs: missing.join(' ') })}
        </p>
      )}

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 font-bold">{t('download.purpose')}</legend>
        {PURPOSES.map((value) => (
          <div key={value} className="grid min-h-11 grid-cols-[auto_1fr] items-start gap-x-3">
            <input
              type="radio"
              id={`purpose-${value}`}
              name="purpose"
              checked={purpose === value}
              onChange={() => choose(value)}
              aria-describedby={`purpose-${value}-hint`}
              className="mt-1 size-5 cursor-pointer accent-ink"
            />
            <label htmlFor={`purpose-${value}`} className="cursor-pointer">
              {t(`download.${value}`)}
            </label>
            <span id={`purpose-${value}-hint`} className="col-start-2 text-sm">
              {t(`download.${value}Hint`)}
            </span>
          </div>
        ))}
      </fieldset>

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={include}
          onChange={(event) => setInclude(event.target.checked)}
          className="size-5 shrink-0 accent-ink"
        />
        {t('download.include')}
      </label>
      {note && <p className="m-0 text-sm">{t(`download.${note}`)}</p>}

      <DownloadButton
        label={t('download.button')}
        failure={t('download.failed')}
        run={() => downloadPdf(project, options)}
      />

      {decorated && (project.template === 'word' || project.template === 'ats') && (
        <p className="m-0 text-sm">{t('download.plainFormats')}</p>
      )}

      {project.template === 'word' && (
        <div className="flex flex-col items-start gap-2">
          <DownloadButton
            variant="secondary"
            label={t('download.word')}
            failure={t('download.fileFailed')}
            run={() => downloadDocx(project, options)}
          />
          <p className="m-0 text-sm">{t('download.wordHint')}</p>
        </div>
      )}

      {project.template === 'ats' && (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-sm">{t('download.texHint')}</p>
          {lost.length > 0 && (
            <p className="m-0 text-sm">{t('download.texMissing', { signs: lost.join(' ') })}</p>
          )}
          <DownloadButton
            variant="secondary"
            label={t('download.tex')}
            failure={t('download.fileFailed')}
            run={() => downloadTex(project, options)}
          />
          {/* a un servicio de fuera no va nada que no se vea, aunque se haya elegido guardar */}
          <OverleafButton
            key={`${purpose}-${include}`}
            project={project}
            data={include ? onlyVisible(project) : null}
          />
        </div>
      )}

      {mine && (
        <div className="flex flex-col items-start gap-2 border-t border-edge pt-4">
          <Button variant="secondary" onClick={() => downloadBackup(project)}>
            {t('download.backup')}
          </Button>
          <p className="m-0 text-sm">{t('download.backupHint')}</p>
        </div>
      )}
    </>
  )
}
