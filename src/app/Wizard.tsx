import { useEffect, useRef, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from 'zustand'
import { Button } from '../design'
import type { Project } from '../model/schema'
import type { ProjectStore } from '../store/projectStore'
import { Download } from './questions/Download'
import { Photo } from './questions/Photo'
import { Contact, Headline, Links, Name } from './questions/Header'
import { Section } from './questions/Section'
import { Sections } from './questions/Sections'
import { Start } from './questions/Start'
import { Summary } from './questions/Summary'
import { Template } from './questions/Template'
import { Tips } from './questions/Tips'
import type { QuestionProps } from './questions/types'
import { go, replace, useRoute } from './route'
import { lastScreen, rememberScreen, screenList, sectionScreen } from './screens'

const FIXED = {
  template: Template,
  start: Start,
  name: Name,
  headline: Headline,
  contact: Contact,
  links: Links,
  summary: Summary,
  photo: Photo,
  sections: Sections,
  download: Download,
}

const isFixed = (screen: string): screen is keyof typeof FIXED => Object.hasOwn(FIXED, screen)

const typing = (target: EventTarget | null) =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement && !['checkbox', 'radio'].includes(target.type))

type Props = { store: ProjectStore; onFile: (file: File) => void }

export function Wizard({ store, onFile }: Props) {
  const { t } = useTranslation()
  const { ready, project, status, update, undo, redo } = useStore(store)
  const route = useRoute()
  const screens = screenList(project)

  const fallback = () => {
    if (ready && status === 'new') return 'template'
    // el apartado que se estaba viendo ya no está (deshacer, otra pestaña)
    if (ready && route.startsWith('s-')) return 'sections'
    const last = lastScreen()
    if (last && screens.includes(last)) return last
    // sin nada recordado es una primera visita: se pinta ya la primera pregunta, sin saltos
    return ready ? 'name' : 'template'
  }
  const screen = screens.includes(route) ? route : fallback()
  const index = screens.indexOf(screen)

  useEffect(() => {
    if (!ready) return
    if (route !== screen) replace(screen)
    rememberScreen(screen)
  }, [ready, route, screen])

  // al cambiar de pregunta, el cursor va al primer campo
  const form = useRef<HTMLFormElement>(null)
  const shown = useRef<string | null>(null)
  useEffect(() => {
    if (!ready) return
    if (shown.current !== null && shown.current !== screen) {
      const target =
        form.current?.querySelector<HTMLElement>(
          'input[type=radio]:checked, input:not([type=checkbox]):not([type=radio]), textarea',
        ) ?? form.current?.querySelector<HTMLElement>('h2')
      target?.focus()
    }
    shown.current = screen
  }, [ready, screen])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || typing(event.target)) return
      const key = event.key.toLowerCase()
      if (key === 'z' && !event.shiftKey) undo()
      else if (key === 'y' || (key === 'z' && event.shiftKey)) redo()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const sectionOf = (id: string, p: Project) => p.sections.find((s) => sectionScreen(s.id) === id)

  const title = (id: string) => {
    if (isFixed(id)) return t(`screen.${id}`)
    const section = sectionOf(id, project)
    return section?.title.trim() || t(`kind.${section?.kind ?? 'custom'}`)
  }

  const next = (event?: FormEvent) => {
    event?.preventDefault()
    const target = screens[index + 1]
    if (target) go(target)
  }

  const section = sectionOf(screen, project)
  const props: QuestionProps = { project, update, next: () => next(), onFile }
  const Fixed = isFixed(screen) ? FIXED[screen] : null

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <details key={screen}>
        <summary className="min-h-11 cursor-pointer py-2 font-bold">{t('nav.index')}</summary>
        <nav aria-label={t('nav.index')}>
          <ol className="m-0 flex list-none flex-col p-0">
            {screens.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={id === screen ? 'step' : undefined}
                  onClick={() => go(id)}
                  className="min-h-11 w-full cursor-pointer px-2 text-left aria-[current=step]:bg-highlight aria-[current=step]:font-bold"
                >
                  {title(id)}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </details>

      <form ref={form} onSubmit={next} noValidate>
        <fieldset disabled={!ready} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
          <h2 tabIndex={-1} className="m-0 font-hand text-3xl leading-tight text-night">
            {isFixed(screen)
              ? t(`question.${screen}`)
              : section?.id.startsWith('pack-')
                ? title(screen)
                : t(`question.${section?.kind ?? 'custom'}`)}
          </h2>

          <div key={screen} className="flex flex-col gap-6">
            {Fixed && <Fixed {...props} />}
            {section && <Section {...props} section={section} />}
            {(section || screen === 'headline' || screen === 'summary') && (
              <Tips
                project={project}
                about={section?.id.startsWith('pack-') ? section.id : (section?.kind ?? screen)}
              />
            )}
          </div>

          <div className="flex justify-between gap-3">
            <Button
              variant="secondary"
              disabled={index <= 0}
              onClick={() => go(screens[index - 1]!)}
            >
              {t('nav.back')}
            </Button>
            {index < screens.length - 1 && <Button type="submit">{t('nav.next')}</Button>}
          </div>
        </fieldset>
      </form>
    </div>
  )
}
