import { useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, PencilCheck } from '../design'
import { removePage, setBackground } from '../model/decor'
import { setSectionVisible } from '../model/operations'
import { BACKGROUNDS, type Project } from '../model/schema'
import { stickerItems, STICKER_NAMES, STICKERS } from '../render/stickers'
import { prepareImage, type Prepared } from './image'

export const COLORS = [
  ['black', '#2b2b2b'],
  ['blue', '#2b4c9b'],
  ['red', '#c0392b'],
  ['green', '#1d6b45'],
  ['yellow', '#ffe45c'],
  ['pink', '#f4a6b8'],
] as const

export type Tool =
  | { kind: 'pencil' | 'pen' | 'marker'; color: string; width: number }
  | { kind: 'erase' }
  | { kind: 'stamp'; name: string; color: string }
  | null

const WIDTHS: Record<'pencil' | 'pen' | 'marker', [number, number, number]> = {
  pencil: [0.4, 0.8, 1.6],
  pen: [0.5, 1, 2],
  marker: [3, 5, 8],
}

const CATEGORIES = ['text', 'sections', 'draw', 'stickers', 'background'] as const
type Category = (typeof CATEGORIES)[number]

/** El lado largo de una imagen suelta o de fondo: nítida al imprimir y ligera. */
const IMAGE_SIDE = 1600

type Props = {
  project: Project
  update: (recipe: (p: Project) => Project) => void
  tool: Tool
  setTool: (tool: Tool) => void
  magnet: boolean
  setMagnet: (on: boolean) => void
  pageCount: number
  onText: () => void
  onSticker: (name: string, color: string) => void
  onImage: (asset: { mime: string; data: string }) => void
  onTry: () => void
  onAddPage: () => void
  /** Hay algo elegido en la hoja: sus opciones necesitan el sitio. */
  busy: boolean
  onCategory: () => void
}

export function Swatches({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (color: string) => void
  label: string
}) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {COLORS.map(([name, color]) => (
        <button
          key={name}
          type="button"
          aria-label={t(`palette.colors.${name}`)}
          aria-pressed={value === color}
          onClick={() => onChange(color)}
          style={{ background: color }}
          className="size-11 cursor-pointer rounded-full border-2 border-edge aria-pressed:border-4 aria-pressed:border-night"
        />
      ))}
    </div>
  )
}

const Choice = (props: { pressed: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-pressed={props.pressed}
    onClick={props.onClick}
    className="min-h-11 cursor-pointer rounded-xs border-2 border-edge px-3 aria-pressed:border-ink aria-pressed:bg-highlight aria-pressed:font-bold"
  >
    {props.children}
  </button>
)

function ImageButton({ label, onImage }: { label: string; onImage: Props['onImage'] }) {
  const { t } = useTranslation()
  const [problem, setProblem] = useState<Extract<Prepared, { ok: false }>['reason'] | null>(null)
  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const prepared = await prepareImage(file, IMAGE_SIDE)
    setProblem(prepared.ok ? null : prepared.reason)
    if (prepared.ok) onImage({ mime: prepared.mime, data: prepared.data })
  }
  return (
    <div>
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xs border-2 border-ink px-3 font-bold text-ink focus-within:outline-3 focus-within:outline-ink hover:bg-highlight">
        {label}
        <input type="file" accept="image/*" className="sr-only" onChange={pick} />
      </label>
      {problem && (
        <p role="alert" className="m-0 text-sm text-red">
          {t(`photo.errors.${problem}`)}
        </p>
      )}
    </div>
  )
}

function Thumb({ name, color }: { name: string; color: string }) {
  const sticker = STICKERS[name]!
  return (
    <svg
      aria-hidden="true"
      viewBox={`${-sticker.w / 2} ${-sticker.h / 2} ${sticker.w} ${sticker.h}`}
      className="size-11"
    >
      {stickerItems(name, sticker.w, color, '').map((item, i) =>
        item.kind === 'path' ? (
          <path
            key={i}
            d={item.d}
            fill={item.fill ?? 'none'}
            stroke={item.stroke}
            strokeWidth={item.width}
            opacity={item.opacity}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null,
      )}
    </svg>
  )
}

export function Palette({ project, update, tool, setTool, ...props }: Props) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<Category | null>(null)
  const [color, setColor] = useState<string>('#2b4c9b')
  const [thickness, setThickness] = useState(1)
  const [stamping, setStamping] = useState(false)
  const drawing = tool && tool.kind !== 'erase' && tool.kind !== 'stamp' ? tool.kind : null
  const { background, extraPages } = project.layout
  const decorated = project.layout.decor.length > 0 || background.kind !== 'template'

  const shown = props.busy ? null : open
  const toggle = (category: Category) => {
    setTool(null)
    setOpen(shown === category ? null : category)
    props.onCategory()
  }
  const arrows = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const from = buttons.indexOf(event.target as HTMLButtonElement)
    buttons[(from + step + buttons.length) % buttons.length]?.focus()
  }
  const pen = (kind: 'pencil' | 'pen' | 'marker', c = color, size = thickness) => {
    // el resaltador empieza en amarillo: es lo que se espera
    const ink = kind === 'marker' && c === '#2b4c9b' ? '#ffe45c' : c
    setColor(ink)
    setTool({ kind, color: ink, width: WIDTHS[kind][size]! })
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        role="toolbar"
        aria-label={t('palette.label')}
        onKeyDown={arrows}
        className="flex justify-between gap-1"
      >
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            aria-expanded={shown === category}
            onClick={() => toggle(category)}
            className="min-h-14 flex-auto cursor-pointer border-b-4 border-transparent px-0.5 text-xs font-bold whitespace-nowrap aria-expanded:border-ink aria-expanded:bg-highlight sm:text-base"
          >
            {t(`palette.${category}`)}
          </button>
        ))}
      </div>

      {shown === 'text' && (
        <Button className="self-start" onClick={props.onText}>
          {t('palette.addText')}
        </Button>
      )}

      {shown === 'sections' && (
        <div
          role="group"
          aria-label={t('palette.onSheet')}
          className="grid grid-cols-1 sm:grid-cols-2"
        >
          {project.sections.map((section) => (
            <PencilCheck
              key={section.id}
              label={section.title.trim() || t(`kind.${section.kind}`)}
              checked={section.visible}
              onChange={(visible) => update((p) => setSectionVisible(p, section.id, visible))}
            />
          ))}
        </div>
      )}

      {shown === 'draw' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {(['pencil', 'pen', 'marker'] as const).map((kind) => (
              <Choice key={kind} pressed={drawing === kind} onClick={() => pen(kind)}>
                {t(`palette.${kind}`)}
              </Choice>
            ))}
            <Choice pressed={tool?.kind === 'erase'} onClick={() => setTool({ kind: 'erase' })}>
              {t('palette.erase')}
            </Choice>
          </div>
          <div role="group" aria-label={t('palette.width')} className="flex flex-wrap gap-2">
            {[0, 1, 2].map((size) => (
              <Choice
                key={size}
                pressed={thickness === size}
                onClick={() => {
                  setThickness(size)
                  if (drawing) pen(drawing, color, size)
                }}
              >
                {t(`palette.widths.${size}`)}
              </Choice>
            ))}
          </div>
          <Swatches
            label={t('palette.color')}
            value={color}
            onChange={(next) => {
              setColor(next)
              if (drawing)
                setTool({ kind: drawing, color: next, width: WIDTHS[drawing][thickness]! })
            }}
          />
        </div>
      )}

      {shown === 'stickers' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {STICKER_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={t(`sticker.${name}`)}
                title={t(`sticker.${name}`)}
                aria-pressed={tool?.kind === 'stamp' ? tool.name === name : undefined}
                onClick={() =>
                  stamping ? setTool({ kind: 'stamp', name, color }) : props.onSticker(name, color)
                }
                className="flex size-14 cursor-pointer items-center justify-center rounded-xs border-2 border-edge bg-sheet hover:border-ink aria-pressed:border-ink aria-pressed:bg-highlight"
              >
                <Thumb name={name} color={color} />
              </button>
            ))}
          </div>
          <Swatches label={t('palette.color')} value={color} onChange={setColor} />
          <PencilCheck
            label={t('palette.stamp')}
            checked={stamping}
            onChange={(on) => {
              setStamping(on)
              if (!on) setTool(null)
            }}
          />
          <ImageButton label={t('palette.addImage')} onImage={props.onImage} />
        </div>
      )}

      {shown === 'background' && (
        <div className="flex flex-wrap gap-2">
          {BACKGROUNDS.filter((kind) => kind !== 'image').map((kind) => (
            <Choice
              key={kind}
              pressed={background.kind === kind}
              onClick={() => update((p) => setBackground(p, kind))}
            >
              {t(`palette.backgrounds.${kind}`)}
            </Choice>
          ))}
          <ImageButton
            label={t('palette.backgrounds.image')}
            onImage={(asset) => update((p) => setBackground(p, 'image', asset))}
          />
        </div>
      )}

      {tool && (
        <div className="flex flex-wrap items-center gap-3 border-2 border-ink p-2">
          <p className="m-0 flex-1 text-sm">
            {t(
              `palette.hint.${tool.kind === 'erase' || tool.kind === 'stamp' ? tool.kind : 'draw'}`,
            )}
          </p>
          <Button variant="secondary" onClick={() => setTool(null)}>
            {t('palette.done')}
          </Button>
        </div>
      )}

      {project.template === 'ats' && decorated && <p className="m-0 text-sm">{t('palette.ats')}</p>}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <PencilCheck
          label={t('palette.magnet')}
          checked={props.magnet}
          onChange={props.setMagnet}
        />
        <button
          type="button"
          className="min-h-11 cursor-pointer underline"
          onClick={props.onAddPage}
        >
          {t('palette.addPage')}
        </button>
        {extraPages > 0 && (
          <button
            type="button"
            className="min-h-11 cursor-pointer underline"
            onClick={() => update((p) => removePage(p, props.pageCount - 1))}
          >
            {t('palette.removePage')}
          </button>
        )}
        <Button variant="secondary" className="ml-auto" onClick={props.onTry}>
          {t('palette.try')}
        </Button>
      </div>
    </div>
  )
}
