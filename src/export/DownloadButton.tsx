import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import type { Project } from '../model/schema'
import { downloadPdf } from './download'

export function DownloadButton({ project, disabled }: { project: Project; disabled?: boolean }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [missing, setMissing] = useState<string[]>([])

  const download = async () => {
    setBusy(true)
    setFailed(false)
    try {
      setMissing((await downloadPdf(project)).missing)
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button onClick={() => void download()} disabled={disabled || busy}>
        {t('download.button')}
      </Button>
      {failed && (
        <p role="alert" className="m-0 text-sm">
          {t('download.failed')}
        </p>
      )}
      {missing.length > 0 && (
        <p role="alert" className="m-0 text-sm">
          {t('download.missing', { signs: missing.join(' ') })}
        </p>
      )}
      <p className="m-0 text-sm">{t('download.noReopen')}</p>
    </div>
  )
}
