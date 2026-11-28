import { useId, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PencilCheck } from '../../design'
import { prepareImage, type Prepared } from '../../editor/image'
import { setPhoto, setPhotoVisible } from '../../model/operations'
import type { QuestionProps } from './types'

type Reason = Extract<Prepared, { ok: false }>['reason']

export function Photo({ project, update }: QuestionProps) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<Reason | null>(null)
  const input = useId()
  const { assetId, visible } = project.layout.photo
  const asset = assetId ? project.assets[assetId] : undefined

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target
    const file = field.files?.[0]
    if (!file) return
    setBusy(true)
    setFailed(null)
    const prepared = await prepareImage(file)
    setBusy(false)
    // para poder volver a elegir el mismo archivo
    field.value = ''
    if (!prepared.ok) return setFailed(prepared.reason)
    update((p) => setPhoto(p, { mime: prepared.mime, data: prepared.data }))
  }

  return (
    <>
      <p className="m-0">{t('photo.optional')}</p>
      {asset && (
        <img src={`data:${asset.mime};base64,${asset.data}`} alt="" className="w-28 self-start" />
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor={input} className="font-bold">
          {t(asset ? 'photo.change' : 'photo.choose')}
        </label>
        <input
          id={input}
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(event) => void choose(event)}
          className="min-h-11 w-full file:mr-3 file:min-h-11 file:cursor-pointer file:border-2 file:border-ink file:bg-cream file:px-4 file:font-bold file:text-ink"
        />
      </div>
      {failed && (
        <p role="alert" className="m-0">
          {t(`photo.errors.${failed}`)}
        </p>
      )}
      {asset && (
        <>
          <PencilCheck
            label={t('photo.show')}
            checked={visible}
            onChange={(checked) => update((p) => setPhotoVisible(p, checked))}
          />
          {/* las demás hojas ya no están pensadas para los filtros */}
          {visible && project.template === 'ats' && <p className="m-0 text-sm">{t('photo.ats')}</p>}
          <button
            type="button"
            className="min-h-11 cursor-pointer self-start underline"
            onClick={() => update((p) => setPhoto(p, null))}
          >
            {t('photo.remove')}
          </button>
        </>
      )}
    </>
  )
}
