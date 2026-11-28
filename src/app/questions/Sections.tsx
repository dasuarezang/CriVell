import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, PencilCheck } from '../../design'
import { LANGS } from '../../i18n'
import { addCustomSection, setCvLanguage, setSectionVisible } from '../../model/operations'
import type { Project } from '../../model/schema'
import { go } from '../route'
import { sectionScreen } from '../screens'
import type { QuestionProps } from './types'

const NAMES = { es: 'Castellano', ca: 'Català', en: 'English' }

export function Sections({ project, update }: QuestionProps) {
  const { t } = useTranslation()
  const language = useId()

  const add = () => {
    let created = ''
    update((p) => {
      const result = addCustomSection(p)
      created = result.sectionId
      return result.project
    })
    if (created) go(sectionScreen(created))
  }

  return (
    <>
      <div role="group" aria-label={t('screen.sections')}>
        {project.sections.map((section) => (
          <PencilCheck
            key={section.id}
            label={section.title.trim() || t(`kind.${section.kind}`)}
            checked={section.visible}
            onChange={(visible) => update((p) => setSectionVisible(p, section.id, visible))}
          />
        ))}
      </div>
      <Button variant="secondary" className="self-start" onClick={add}>
        {t('field.addSection')}
      </Button>
      <div className="flex flex-col gap-1">
        <label htmlFor={language} className="font-bold">
          {t('field.cvLanguage')}
        </label>
        <select
          id={language}
          value={project.cvLanguage}
          onChange={(event) =>
            update((p) => setCvLanguage(p, event.target.value as Project['cvLanguage']))
          }
          className="min-h-12 border-b-2 border-graphite bg-cream px-2 text-lg"
        >
          {LANGS.map((lang) => (
            <option key={lang} value={lang}>
              {NAMES[lang]}
            </option>
          ))}
        </select>
      </div>
    </>
  )
}
