import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import type { Project } from '../model/schema'
import { downloadPdf } from './download'

export function DownloadButton({ project }: { project: Project }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const download = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await downloadPdf(project)
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button onClick={() => void download()} disabled={busy}>
        {t('download.button')}
      </Button>
      {failed && (
        <p role="alert" className="m-0 text-sm">
          {t('download.failed')}
        </p>
      )}
      <p className="m-0 text-sm">{t('download.noReopen')}</p>
    </div>
  )
}
