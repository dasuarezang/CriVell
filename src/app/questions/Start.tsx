import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, TextField } from '../../design'
import { OpenButton } from '../../import/OpenButton'
import { setCvType, setHeader } from '../../model/operations'
import type { QuestionProps } from './types'

const PROFILES = ['student', 'phd', 'industry', 'faculty'] as const

export function Start({ update, next, onFile }: QuestionProps) {
  const { t } = useTranslation()
  const [other, setOther] = useState('')

  const startOther = () => {
    update((p) => {
      const typed = setCvType(p, 'general')
      return other.trim() ? setHeader(typed, { headline: other.trim() }) : typed
    })
    next()
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        {PROFILES.map((profile) => (
          <Button
            key={profile}
            variant="secondary"
            className="text-left"
            onClick={() => {
              update((p) => setCvType(p, profile))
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
      <Button variant="secondary" className="self-start" onClick={startOther}>
        {t('start.go')}
      </Button>
      {onFile && <OpenButton onFile={onFile} />}
    </>
  )
}
