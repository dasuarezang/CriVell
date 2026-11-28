import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import { duplicatePiece, removePiece, updatePiece } from '../model/decor'
import type { Piece, Project } from '../model/schema'
import { STICKERS } from '../render/stickers'
import { Swatches } from './Palette'
import { resized, sizeOf } from './size'

type Props = {
  piece: Piece
  name: string
  update: (recipe: (p: Project) => Project, key?: string) => void
  onClose: () => void
  onRemoved: () => void
  /** Hoja en la que se ve, y cuántas hay. */
  page: number
  pages: number
  onPage: (page: number) => void
}

export function PiecePanel(props: Props) {
  const { piece, name, update, onClose, page, pages } = props
  const { t } = useTranslation()
  const patch = (values: Record<string, unknown>, key?: string) =>
    update((p) => updatePiece(p, piece.id, values), key && `piece.${piece.id}.${key}`)
  const size = sizeOf(piece)
  const written = piece.kind === 'text' || (piece.kind === 'sticker' && STICKERS[piece.name]?.text)

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    onChange: (v: number) => void,
  ) => (
    <label className="flex min-h-11 items-center gap-3">
      <span className="w-20 shrink-0">{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={Math.round(value)}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-h-11 min-w-0 flex-1 accent-ink"
      />
    </label>
  )

  return (
    <section aria-label={t('editor.panel', { name })} className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 font-hand text-2xl leading-tight text-night">{name}</p>
        <button
          type="button"
          className="min-h-11 cursor-pointer underline"
          aria-label={t('editor.close')}
          onClick={onClose}
        >
          ✕
        </button>
      </div>
      {written && (piece.kind === 'text' || piece.kind === 'sticker') && (
        <textarea
          aria-label={t('piece.text')}
          value={piece.text}
          rows={piece.kind === 'text' ? 2 : 1}
          maxLength={piece.kind === 'text' ? 2000 : 200}
          onChange={(event) => patch({ text: event.target.value }, 'text')}
          className="border-b-2 border-graphite bg-sheet p-2 text-base"
        />
      )}
      {piece.kind !== 'image' && (
        <Swatches
          label={t('palette.color')}
          value={piece.color}
          onChange={(color) => patch({ color })}
        />
      )}
      {slider(t('photo.size'), size.value, size.min, size.max, (v) =>
        patch(resized(piece, v), 'size'),
      )}
      {slider(t('photo.turn'), piece.rotation, -180, 180, (rotation) =>
        patch({ rotation }, 'turn'),
      )}
      <div className="flex flex-wrap gap-3">
        {page > 0 && (
          <Button variant="secondary" onClick={() => props.onPage(page - 1)}>
            {t('piece.prevPage')}
          </Button>
        )}
        {page < pages - 1 && (
          <Button variant="secondary" onClick={() => props.onPage(page + 1)}>
            {t('piece.nextPage')}
          </Button>
        )}
        {piece.kind === 'text' && (
          <Button
            variant="secondary"
            onClick={() => patch({ font: piece.font === 'hand' ? 'body' : 'hand' })}
          >
            {t(piece.font === 'hand' ? 'piece.printed' : 'piece.handwritten')}
          </Button>
        )}
        {piece.anchor && (
          <Button variant="secondary" onClick={() => patch({ anchor: null })}>
            {t('piece.detach')}
          </Button>
        )}
        <Button variant="secondary" onClick={() => update((p) => duplicatePiece(p, piece.id))}>
          {t('piece.duplicate')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            update((p) => removePiece(p, piece.id))
            props.onRemoved()
          }}
        >
          {t('piece.remove')}
        </Button>
      </div>
      {piece.anchor && <p className="m-0 text-sm">{t('piece.anchored')}</p>}
    </section>
  )
}
