import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { prepareImage, type Prepared } from '../../editor/image'
import type { Project } from '../../model/schema'

/** En la hoja mide 9 mm: con esto sale nítido y apenas pesa. */
const LOGO_SIDE = 240

type Props = {
  asset: Project['assets'][string] | undefined
  onChange: (asset: Project['assets'][string] | null) => void
}

export function LogoField({ asset, onChange }: Props) {
  const { t } = useTranslation()
  const [problem, setProblem] = useState<Extract<Prepared, { ok: false }>['reason'] | null>(null)

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const prepared = await prepareImage(file, LOGO_SIDE)
    setProblem(prepared.ok ? null : prepared.reason)
    if (prepared.ok) onChange({ mime: prepared.mime, data: prepared.data })
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {asset && (
          <img
            src={`data:${asset.mime};base64,${asset.data}`}
            alt=""
            className="size-11 bg-sheet object-contain"
          />
        )}
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xs border-2 border-ink px-3 font-bold text-ink focus-within:outline-3 focus-within:outline-ink hover:bg-highlight">
          {t(asset ? 'logo.change' : 'logo.choose')}
          <input type="file" accept="image/*" className="sr-only" onChange={pick} />
        </label>
        {asset && (
          <button
            type="button"
            className="min-h-11 cursor-pointer underline"
            onClick={() => onChange(null)}
          >
            {t('logo.remove')}
          </button>
        )}
      </div>
      <p className="m-0 text-sm">{t('logo.where')}</p>
      {problem && (
        <p role="alert" className="m-0 text-sm text-red">
          {t(`photo.errors.${problem}`)}
        </p>
      )}
    </div>
  )
}
