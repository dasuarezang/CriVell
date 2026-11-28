import { useTranslation } from 'react-i18next'
import { TextField } from '../../design'
import { setSummary } from '../../model/operations'
import type { QuestionProps } from './types'

export function Summary({ project, update }: QuestionProps) {
  const { t } = useTranslation()
  const section = project.sections.find((s) => s.kind === 'summary')

  return (
    <TextField
      label={t('field.summary')}
      value={section?.kind === 'summary' ? section.text : ''}
      onChange={(value) => update((p) => setSummary(p, value), 'summary')}
      placeholder={t('field.summaryExample')}
      multiline
    />
  )
}
