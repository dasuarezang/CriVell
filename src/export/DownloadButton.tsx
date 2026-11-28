import { useState } from 'react'
import { Button } from '../design'

type Props = {
  label: string
  /** Lo que se dice si no sale. */
  failure: string
  run: () => Promise<unknown>
  variant?: 'secondary'
}

export function DownloadButton({ label, failure, run, variant }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const download = async () => {
    setBusy(true)
    setFailed(false)
    try {
      await run()
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button variant={variant} onClick={() => void download()} disabled={busy}>
        {label}
      </Button>
      {failed && (
        <p role="alert" className="m-0 text-sm">
          {failure}
        </p>
      )}
    </div>
  )
}
