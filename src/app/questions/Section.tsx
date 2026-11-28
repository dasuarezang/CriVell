import { useTranslation } from 'react-i18next'
import { TextField } from '../../design'
import { setSectionTitle } from '../../model/operations'
import type { Section as SectionData } from '../../model/schema'
import { EntryList } from './EntryList'
import type { QuestionProps } from './types'

export function Section({ project, section, update }: QuestionProps & { section: SectionData }) {
  const { t } = useTranslation()

  return (
    <>
      {section.kind === 'custom' && (
        <TextField
          label={t('field.sectionTitle')}
          value={section.title}
          onChange={(value) =>
            update((p) => setSectionTitle(p, section.id, value), `${section.id}.title`)
          }
        />
      )}
      {section.kind !== 'summary' && (
        <EntryList project={project} section={section} update={update} />
      )}
    </>
  )
}
