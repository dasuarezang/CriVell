import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, PencilCheck, TextField } from '../../design'
import { Mascot } from '../../design/Mascot'
import { setHeader } from '../../model/operations'
import { chooseProfile, setPack, soundsTelecom } from '../../model/packs'
import type { QuestionProps } from './types'

const PROFILES = ['student', 'phd', 'industry', 'faculty'] as const

export function Start({ project, update, next }: QuestionProps) {
  const { t } = useTranslation()
  const [other, setOther] = useState('')

  const startOther = () => {
    update((p) => {
      const sector = soundsTelecom(other) ? setPack(p, 'telecom') : p
      const typed = chooseProfile(sector, 'general')
      return other.trim() ? setHeader(typed, { headline: other.trim() }) : typed
    })
    next()
  }

  return (
    <>
      <PencilCheck
        label={t('start.telecom')}
        checked={project.pack === 'telecom'}
        onChange={(on) => update((p) => setPack(p, on ? 'telecom' : 'generic'))}
      />
      <div className="flex flex-col gap-3">
        {PROFILES.map((profile) => (
          <Button
            key={profile}
            variant="secondary"
            className="text-left"
            onClick={() => {
              update((p) => chooseProfile(p, profile))
              next()
            }}
          >
            {t(`start.${profile}`)}
          </Button>
        ))}
      </div>
      <TextField
        label={t('start.other')}
        value={other}
        onChange={setOther}
        placeholder={t('start.otherExample')}
        onEnter={startOther}
      />
      <div className="flex items-end justify-between gap-3">
        <Button variant="secondary" onClick={startOther}>
          {t('start.go')}
        </Button>
        <Mascot name="pencil" className="h-24" />
      </div>
    </>
  )
}
