import { useTranslation } from 'react-i18next'
import { DownloadButton } from '../../export/DownloadButton'
import { layoutSheet } from '../../render/layout'
import { measure } from '../../render/measure'
import { missingChars } from '../../render/missing'
import type { QuestionProps } from './types'

export function Download({ project }: QuestionProps) {
  const { t } = useTranslation()
  const pages = layoutSheet(project, measure).pages.length
  const missing = missingChars(project)

  return (
    <>
      <p className="m-0">{t('download.pages', { count: pages })}</p>
      {missing.length > 0 && (
        <p role="alert" className="m-0">
          {t('download.missing', { signs: missing.join(' ') })}
        </p>
      )}
      <DownloadButton project={project} />
    </>
  )
}
