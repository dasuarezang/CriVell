import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PencilCheck, Sheet, TextField } from '../design'
import { Logo } from '../design/Logo'
import { LanguageSwitcher } from '../i18n/LanguageSwitcher'

const SECTIONS = ['experience', 'education', 'projects'] as const
type SectionId = (typeof SECTIONS)[number]

export function App() {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [shown, setShown] = useState<Record<SectionId, boolean>>({
    experience: true,
    education: true,
    projects: true,
  })

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-8 border-b border-edge bg-cream px-4 py-2 md:px-12">
        <Logo />
        <LanguageSwitcher />
      </header>

      <main className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 lg:grid-cols-[16rem_minmax(0,29rem)_16rem] lg:justify-center lg:gap-12">
        <div className="flex min-w-0 flex-col gap-7">
          <TextField label={t('home.nameLabel')} value={name} onChange={setName} />

          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-1 p-0 font-bold">{t('home.sectionsLabel')}</legend>
            {SECTIONS.map((id) => (
              <PencilCheck
                key={id}
                label={t(`sections.${id}`)}
                checked={shown[id]}
                onChange={(checked) => setShown((current) => ({ ...current, [id]: checked }))}
              />
            ))}
          </fieldset>

          <p className="m-0 text-sm">{t('home.status')}</p>
        </div>

        <div className="min-w-0">
          <Sheet label={t('sheet.label')}>
            <h2 className="m-0 text-2xl leading-tight font-bold break-words text-night">
              {name || t('sheet.emptyName')}
            </h2>
            <p className="mt-1 mb-0 text-sm break-words text-muted">{t('examples.contact')}</p>
            {SECTIONS.filter((id) => shown[id]).map((id) => (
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
