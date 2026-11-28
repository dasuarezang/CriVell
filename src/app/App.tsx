import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { Button, PencilCheck, TextField } from '../design'
import { Logo } from '../design/Logo'
import { DownloadButton } from '../export/DownloadButton'
import { exampleProject } from '../i18n/example'
import { LanguageSwitcher } from '../i18n/LanguageSwitcher'
import { setHeader, setSectionVisible } from '../model/operations'
import { SheetView } from '../render/SheetView'
import type { ProjectStore } from '../store/projectStore'

const SECTIONS = ['experience', 'education', 'projects'] as const

export function App({ store }: { store: ProjectStore }) {
  const { t } = useTranslation()
  const { ready, project, status, saveFailed, canSave, canUndo, canRedo, update, undo, redo } =
    useStore(store)
  const { name } = project.header
  const shown = (id: string) => project.sections.some((s) => s.id === id && s.visible)

  const [example, setExample] = useState(false)
  // el ejemplo solo se mira: no se guarda ni toca lo escrito
  const sheet = example
    ? {
        ...exampleProject(),
        sections: exampleProject().sections.map((s) => ({
          ...s,
          visible: project.sections.some((own) => own.id === s.id && own.visible),
        })),
      }
    : project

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

      <main className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 lg:grid-cols-[16rem_minmax(0,40rem)_16rem] lg:justify-center lg:gap-12">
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
              onChange={(value) => update((p) => setHeader(p, { name: value }), 'header.name')}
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

          <PencilCheck label={t('home.example')} checked={example} onChange={setExample} />

          <p role="status" className="m-0 text-sm">
            {t(`save.${saveMessage()}`)}
          </p>
          <DownloadButton project={sheet} disabled={!ready} />
        </div>

        <div className="min-w-0">
          <SheetView project={sheet} label={t('sheet.label')} />
        </div>
      </main>
    </>
  )
}
