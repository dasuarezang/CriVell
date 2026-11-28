import { useTranslation } from 'react-i18next'
import { PostIt } from '../../design'
import { adviceFor } from '../../model/packs'
import type { Project } from '../../model/schema'

/** Un consejo y un ejemplo para leer: nunca se escriben solos en el CV. */
export function Tips({ project, about }: { project: Project; about: string }) {
  const { t, i18n } = useTranslation()
  const advice = adviceFor(project, about)
  if (!advice) return null
  const { tip, example } = advice

  return (
    <PostIt>
      <p className="m-0">{tip[i18n.language as keyof typeof tip]}</p>
      <p className="m-0 mt-3 font-body text-sm">
        <strong>{t('tips.example')}</strong>{' '}
        <span lang={project.cvLanguage}>{example[project.cvLanguage]}</span>
      </p>
    </PostIt>
  )
}
