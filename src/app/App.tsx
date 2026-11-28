import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { Button, PencilCheck, Sheet, TextField } from '../design'
import { Logo } from '../design/Logo'
import { LanguageSwitcher } from '../i18n/LanguageSwitcher'
import { setHeaderName, setSectionVisible } from '../model/operations'
import type { ProjectStore } from '../store/projectStore'

const SECTIONS = ['experience', 'education', 'projects'] as const

export function App({ store }: { store: ProjectStore }) {
  const { t } = useTranslation()
  const { ready, project, status, saveFailed, canSave, canUndo, canRedo, update, undo, redo } =
    useStore(store)
  const { name } = project.header
  const shown = (id: string) => project.sections.some((s) => s.id === id && s.visible)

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

      <main className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 lg:grid-cols-[16rem_minmax(0,29rem)_16rem] lg:justify-center lg:gap-12">
        <div className="flex min-w-0 flex-col gap-7">
          <div className="flex gap-3">
            <Button variant="secondary" onClick={undo} disabled={!canUndo}>
              {t('home.undo')}
            </Button>
            <Button variant="secondary" onClick={redo} disabled={!canRedo}>
              {t('home.redo')}
            </Button>
          </div>

          <fieldset disabled={!ready} className="m-0 flex min-w-0 flex-col gap-7 border-0 p-0">
            <TextField
              label={t('home.nameLabel')}
              value={name}
              onChange={(value) => update((p) => setHeaderName(p, value), 'header.name')}
            />

            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1 p-0 font-bold">{t('home.sectionsLabel')}</legend>
              {SECTIONS.map((id) => (
                <PencilCheck
                  key={id}
                  label={t(`sections.${id}`)}
                  checked={shown(id)}
                  onChange={(checked) => update((p) => setSectionVisible(p, id, checked))}
                />
              ))}
            </fieldset>
          </fieldset>

          <p role="status" className="m-0 text-sm">
            {t(`save.${saveMessage()}`)}
          </p>
          <p className="m-0 text-sm">{t('home.status')}</p>
        </div>

        <div className="min-w-0">
          <Sheet label={t('sheet.label')}>
            <h2 className="m-0 text-2xl leading-tight font-bold break-words text-night">
              {name || t('sheet.emptyName')}
            </h2>
            <p className="mt-1 mb-0 text-sm break-words text-muted">{t('examples.contact')}</p>
            {SECTIONS.filter(shown).map((id) => (
              <div key={id} className="mt-7">
                <h3 className="m-0 border-b border-grid pb-1 text-sm font-bold text-ink">
                  {t(`sections.${id}`)}
                </h3>
                <p className="mt-2 mb-0 text-sm leading-relaxed">{t(`examples.${id}`)}</p>
              </div>
            ))}
          </Sheet>
        </div>
      </main>
    </>
  )
}
