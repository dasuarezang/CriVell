import { useTranslation } from 'react-i18next'
import { LANGS, setLang, type Lang } from '.'

const NAMES: Record<Lang, string> = { es: 'Castellano', ca: 'Català', en: 'English' }

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()

  return (
    <div role="group" aria-label={t('language.label')} className="flex flex-wrap gap-x-5 text-sm">
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-pressed={i18n.language === lang}
          onClick={() => void setLang(lang)}
          className="min-h-11 cursor-pointer text-muted underline-offset-4 hover:underline aria-pressed:font-bold aria-pressed:text-graphite"
        >
          {NAMES[lang]}
        </button>
      ))}
    </div>
  )
}
