import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { Button } from '../design'
import { Logo } from '../design/Logo'
import { LanguageSwitcher } from '../i18n/LanguageSwitcher'
import { SheetEditor } from '../editor/SheetEditor'
import { useOpenCv } from '../import/useOpenCv'
import type { ProjectStore } from '../store/projectStore'
import { go } from './route'
import { Wizard } from './Wizard'

const VIEWS = ['questions', 'sheet'] as const

export function App({ store }: { store: ProjectStore }) {
  const { t } = useTranslation()
  const { ready, status, saveFailed, canSave, canUndo, canRedo, undo, redo } = useStore(store)
  // en pantallas pequeñas no caben las dos cosas a la vez
  const [view, setView] = useState<(typeof VIEWS)[number]>('questions')
  const hidden = (name: typeof view) => (view === name ? '' : 'max-lg:hidden')
  const opened = useCallback(() => {
    go('name')
    setView('questions')
  }, [])
  const { open, notice } = useOpenCv(store, opened)

  const saveMessage = () => {
    if (!ready) return 'loading'
    if (status === 'newer' || status === 'unavailable') return status
    if (status === 'recovered' && !canSave) return 'locked'
    if (saveFailed) return 'failed'
    return status === 'recovered' ? 'recovered' : 'ok'
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-8 border-b border-edge bg-cream px-4 py-2 md:px-12">
        <Logo />
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:grid lg:grid-cols-[minmax(18rem,26rem)_minmax(0,40rem)] lg:items-start lg:justify-center lg:gap-12">
        <div className="flex gap-2 lg:hidden">
          {VIEWS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className="min-h-11 flex-1 cursor-pointer border-b-4 border-transparent font-bold aria-pressed:border-ink"
            >
              {t(`nav.${name}`)}
            </button>
          ))}
        </div>

        <div className={`flex min-w-0 flex-col gap-6 ${hidden('questions')}`}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={undo} disabled={!canUndo}>
              {t('home.undo')}
            </Button>
            <Button variant="secondary" onClick={redo} disabled={!canRedo}>
              {t('home.redo')}
            </Button>
            <p role="status" className="m-0 basis-full text-sm">
              {t(`save.${saveMessage()}`)}
            </p>
          </div>
          {notice}
          <Wizard store={store} onFile={(file) => void open(file)} />
        </div>

        <div
          // si hay varias páginas se desplaza por dentro, también con el teclado
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          role="group"
          aria-label={t('nav.preview')}
          className={`min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto ${hidden('sheet')}`}
        >
          <SheetEditor
            store={store}
            onEdit={(screen) => {
              go(screen)
              setView('questions')
            }}
          />
        </div>
      </main>
    </>
  )
}
