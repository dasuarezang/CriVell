import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Highlight, PencilCheck, PostIt, Sheet, TextField, WashiTape } from '../design'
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
    <div className="mx-auto max-w-5xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <Logo tagline={t('tagline')} />
        <LanguageSwitcher />
      </header>

      <main className="grid items-start gap-10 pt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-14 md:pt-10">
        <div className="flex min-w-0 flex-col gap-7">
          <div>
            <h2 className="m-0 font-hand text-4xl leading-tight">{t('home.title')}</h2>
            <p className="mt-2 mb-0">{t('home.status')}</p>
          </div>

          <TextField
            label={t('home.nameLabel')}
            hint={t('home.nameHint')}
            value={name}
            onChange={setName}
          />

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

          <div className="max-w-xs">
            <PostIt>{t('home.tip')}</PostIt>
          </div>
        </div>

        <div className="relative min-w-0">
          <WashiTape className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 -rotate-3" />
          <Sheet label={t('sheet.label')}>
            <h3 className="m-0 text-2xl font-bold break-words text-ink">
              {name || t('sheet.emptyName')}
            </h3>
            {SECTIONS.filter((id) => shown[id]).map((id) => (
              <div key={id} className="mt-6">
                <h4 className="m-0 border-b border-rule pb-1 text-base font-bold">
                  {t(`sections.${id}`)}
                </h4>
                <p className="mt-2 mb-0 text-sm leading-relaxed">
                  {id === 'projects' ? (
                    <Highlight>{t(`examples.${id}`)}</Highlight>
                  ) : (
                    t(`examples.${id}`)
                  )}
                </p>
              </div>
            ))}
          </Sheet>
        </div>
      </main>
    </div>
  )
}
