import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import { setPhotoVisible } from '../model/operations'
import type { Project } from '../model/schema'
import { PHOTO_WIDTH, type PhotoPosition } from '../render/photo'

type Props = {
  position: PhotoPosition
  moved: boolean
  update: (recipe: (p: Project) => Project) => void
  onMove: (to: PhotoPosition, key?: string) => void
  onHome: () => void
  onQuestion: () => void
  onClose: () => void
}

export function PhotoPanel({ position, moved, onMove, ...props }: Props) {
  const { t } = useTranslation()
  const slider = (
    label: string,
    key: 'width' | 'rotation',
    min: number,
    max: number,
    unit: string,
  ) => (
    <label className="flex min-h-11 items-center gap-3">
      <span className="w-20 shrink-0">{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={Math.round(position[key])}
        onChange={(event) =>
          onMove({ ...position, [key]: Number(event.target.value) }, `photo.${key}`)
        }
        className="min-h-11 min-w-0 flex-1 accent-ink"
      />
      <span aria-hidden="true" className="w-14 text-right">
        {Math.round(position[key])}
        {unit}
      </span>
    </label>
  )

  return (
    <section
      aria-label={t('editor.panel', { name: t('photo.block') })}
      className="flex flex-col gap-2"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 font-hand text-2xl leading-tight text-night">{t('photo.block')}</p>
        <button
          type="button"
          className="min-h-11 cursor-pointer underline"
          aria-label={t('editor.close')}
          onClick={props.onClose}
        >
          ✕
        </button>
      </div>
      {slider(t('photo.size'), 'width', PHOTO_WIDTH.min, PHOTO_WIDTH.max, ' mm')}
      {slider(t('photo.turn'), 'rotation', -180, 180, '°')}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={props.onQuestion}>
          {t('editor.question')}
        </Button>
        {moved && (
          <Button variant="secondary" onClick={props.onHome}>
            {t('photo.home')}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            props.update((p) => setPhotoVisible(p, false))
            props.onClose()
          }}
        >
          {t('photo.hide')}
        </Button>
      </div>
    </section>
  )
}
