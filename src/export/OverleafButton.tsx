import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import type { Project } from '../model/schema'
import { overleafFields, sendToOverleaf } from './overleaf'

type Props = {
  project: Project
  /** Los datos para editar que viajarían: nunca lo oculto. */
  data: Project | null
}

export function OverleafButton({ project, data }: Props) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  const [fields, setFields] = useState<Record<string, string> | null>(null)
  const [failed, setFailed] = useState(false)

  const ask = async () => {
    setAsking(true)
    setFields(null)
    setFailed(false)
    try {
      setFields(await overleafFields(project, data))
    } catch (error) {
      console.error(error)
      setFailed(true)
      setAsking(false)
    }
  }

  if (!asking)
    return (
      <div className="flex flex-col items-start gap-2">
        <Button variant="secondary" onClick={() => void ask()}>
          {t('download.overleaf')}
        </Button>
        {failed && (
          <p role="alert" className="m-0 text-sm">
            {t('download.fileFailed')}
          </p>
        )}
      </div>
    )

  return (
    <div role="group" aria-label={t('download.overleaf')} className="flex flex-col gap-3">
      <p role="alert" className="m-0">
        {t('download.overleafAsk')}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={!fields}
          onClick={() => {
            sendToOverleaf(fields!)
            setAsking(false)
          }}
        >
          {t('download.overleafSend')}
        </Button>
        <Button variant="secondary" onClick={() => setAsking(false)}>
          {t('open.cancel')}
        </Button>
      </div>
    </div>
  )
}
