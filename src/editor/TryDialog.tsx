import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import type { Project } from '../model/schema'
import type { Warning } from '../render/layout'
import { SheetView } from '../render/SheetView'

export const WARNING_KEY: Record<Warning, string> = {
  'photo-covers-text': 'editor.covered',
  'decor-covers-text': 'editor.decorCovers',
  'low-contrast': 'editor.faint',
}

type Props = { project: Project; warnings: Warning[]; onClose: () => void }

/** La hoja limpia, como la verá quien la reciba, con lo que conviene mirar antes. */
export function TryDialog({ project, warnings, onClose }: Props) {
  const { t } = useTranslation()
  const close = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    close.current?.querySelector('button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      // solo hay un mando: el tabulador no se va a lo de detrás
      else if (event.key === 'Tab') {
        event.preventDefault()
        close.current?.querySelector('button')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      before?.focus()
    }
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('palette.tryTitle')}
      className="fixed inset-0 z-50 overflow-y-auto bg-desk p-4"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <div ref={close} className="sticky top-0 flex flex-wrap items-center gap-3 bg-desk py-2">
          <p className="m-0 flex-1 font-hand text-3xl text-night">{t('palette.tryTitle')}</p>
          <Button onClick={onClose}>{t('palette.back')}</Button>
        </div>
        {warnings.length > 0 ? (
          <ul className="m-0 flex flex-col gap-1 border-2 border-ink bg-cream p-3 pl-7">
            {warnings.map((warning) => (
              <li key={warning}>{t(WARNING_KEY[warning])}</li>
            ))}
          </ul>
        ) : (
          <p className="m-0">{t('palette.allGood')}</p>
        )}
        <SheetView project={project} label={t('sheet.label')} />
      </div>
    </div>
  )
}
