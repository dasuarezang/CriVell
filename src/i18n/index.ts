import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { ca } from './ca'
import { en } from './en'
import { es } from './es'

export const LANGS = ['es', 'ca', 'en'] as const
export type Lang = (typeof LANGS)[number]

const STORAGE_KEY = 'crivell.lang'

const isLang = (value: string): value is Lang => (LANGS as readonly string[]).includes(value)

export function resolveLang(stored: string | null, browser: readonly string[]): Lang {
  if (stored && isLang(stored)) return stored
  return browser.map((tag) => tag.slice(0, 2).toLowerCase()).find(isLang) ?? 'es'
}

function storedLang(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

const initial = resolveLang(storedLang(), navigator.languages)

void i18n.use(initReactI18next).init({
  lng: initial,
  fallbackLng: 'es',
  resources: { es: { translation: es }, ca: { translation: ca }, en: { translation: en } },
  interpolation: { escapeValue: false },
})
document.documentElement.lang = initial

export async function setLang(lang: Lang): Promise<void> {
  await i18n.changeLanguage(lang)
  document.documentElement.lang = lang
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // sin almacenamiento, el idioma dura lo que dure la pestaña
  }
}
