import { useTranslation } from 'react-i18next'
import { LANGS, setLang, type Lang } from '.'

const NAMES: Record<Lang, string> = { es: 'Castellano', ca: 'Català', en: 'English' }

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()

  return (
    <div role="group" aria-label={t('language.label')} className="flex flex-wrap gap-x-4">
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-pressed={i18n.language === lang}
          onClick={() => void setLang(lang)}
          className="min-h-11 cursor-pointer underline-offset-4 aria-pressed:font-bold aria-pressed:text-ink aria-pressed:underline aria-pressed:decoration-ochre aria-pressed:decoration-3"
        >
          {NAMES[lang]}
        </button>
      ))}
    </div>
  )
}
