import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, TextField } from '../../design'
import { emptyRole, setEntryLogo, updateEntry } from '../../model/operations'
import type { Section } from '../../model/schema'
import { FIELDS, type EntryKind, type Field } from './fields'
import { ListField } from './ListField'
import { LogoField } from './LogoField'
import { DateField, PeriodField } from './PeriodField'
import type { QuestionProps } from './types'

type Position = Extract<Section, { kind: 'experience' }>['entries'][number]
type Role = Position['roles'][number]
type Quote = NonNullable<Position['quote']>
type Period = Role['period']

export type Entry = { id: string } & Record<string, unknown>

/** Enter baja al siguiente campo: dentro de una entrada no se cambia de pregunta. */
function enterGoesDown(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Enter' || event.defaultPrevented) return
  if (!(event.target instanceof HTMLInputElement)) return
  event.preventDefault()
  const fields = [...event.currentTarget.querySelectorAll<HTMLElement>('input, textarea, select')]
  fields[fields.indexOf(event.target) + 1]?.focus()
}

function Roles({
  roles,
  change,
}: {
  roles: Role[]
  change: (roles: Role[], key?: string) => void
}) {
  const { t } = useTranslation()
  const set = (id: string, patch: Partial<Role>, key?: string) =>
    change(
      roles.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      key && `${id}.${key}`,
    )

  return (
    <div className="flex flex-col gap-4">
      {roles.map((role) => (
        <div key={role.id} className="flex flex-col gap-4 border-l-2 border-edge pl-3">
          <TextField
            label={t('role.title')}
            value={role.title}
            onChange={(title) => set(role.id, { title }, 'title')}
            placeholder={t('role.titleExample')}
          />
          <PeriodField
            value={role.period}
            onChange={(period: Period, part) => set(role.id, { period }, part)}
          />
          <ListField
            label={t('role.bullets')}
            values={role.bullets}
            onChange={(bullets, i) =>
              set(role.id, { bullets }, i === undefined ? undefined : `bullets.${i}`)
            }
            placeholder={t('role.bulletsExample')}
          />
          {roles.length > 1 && (
            <button
              type="button"
              className="min-h-11 cursor-pointer self-start underline"
              onClick={() => change(roles.filter((r) => r.id !== role.id))}
            >
              {t('role.remove')}
            </button>
          )}
        </div>
      ))}
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => change([...roles, emptyRole()])}
      >
        {t('role.add')}
      </Button>
    </div>
  )
}

function QuoteFields({
  quote,
  change,
}: {
  quote: Quote | null
  change: (quote: Quote | null, key: string) => void
}) {
  const { t } = useTranslation()
  const value = quote ?? { text: '', author: '', role: '' }
  const set = (key: keyof Quote, typed: string) => {
    const next = { ...value, [key]: typed }
    change(next.text || next.author || next.role ? next : null, key)
  }

  return (
    <details open={quote !== null || undefined}>
      <summary className="min-h-11 cursor-pointer py-2 font-bold">{t('quote.title')}</summary>
      <div className="flex flex-col gap-4">
        <TextField
          label={t('quote.text')}
          value={value.text}
          onChange={(v) => set('text', v)}
          multiline
        />
        <TextField
          label={t('quote.author')}
          value={value.author}
          onChange={(v) => set('author', v)}
        />
        <TextField label={t('quote.role')} value={value.role} onChange={(v) => set('role', v)} />
      </div>
    </details>
  )
}

type FormProps = Pick<QuestionProps, 'project' | 'update'> & {
  sectionId: string
  kind: EntryKind
  entry: Entry
}

export function EntryForm({ project, update, sectionId, kind, entry }: FormProps) {
  const { t, i18n } = useTranslation()
  const set = (field: string, value: unknown, key?: string) =>
    update(
      (p) => updateEntry(p, sectionId, entry.id, { [field]: value }),
      key && `${sectionId}.${entry.id}.${key}`,
    )
  const example = (key: string) =>
    i18n.exists(`example.${kind}.${key}`) ? t(`example.${kind}.${key}` as never) : undefined

  const control = ({ key, type }: Field) => {
    const label = t(`entry.${kind}.${key}` as never) as string
    switch (type) {
      case 'text':
      case 'area':
        return (
          <TextField
            key={key}
            label={label}
            value={entry[key] as string}
            onChange={(value) => set(key, value, key)}
            placeholder={example(key)}
            multiline={type === 'area'}
          />
        )
      case 'list':
        return (
          <ListField
            key={key}
            label={label}
            values={entry[key] as string[]}
            onChange={(values, i) => set(key, values, i === undefined ? undefined : `${key}.${i}`)}
            placeholder={example(key)}
          />
        )
      case 'period':
        return (
          <PeriodField
            key={key}
            value={entry[key] as Period}
            onChange={(value, part) => set(key, value, `${key}.${part}`)}
          />
        )
      case 'date':
        return (
          <DateField
            key={key}
            value={entry[key] as string}
            onChange={(value) => set(key, value, key)}
            yearLabel={t('period.year')}
            monthLabel={t('period.month')}
          />
        )
      case 'roles':
        return (
          <Roles
            key={key}
            roles={entry[key] as Role[]}
            change={(roles, part) => set(key, roles, part)}
          />
        )
      case 'quote':
        return (
          <QuoteFields
            key={key}
            quote={entry[key] as Quote | null}
            change={(quote, part) => set(key, quote, `quote.${part}`)}
          />
        )
    }
  }

  return (
    <div role="presentation" onKeyDown={enterGoesDown} className="flex flex-col gap-4">
      {FIELDS[kind].map(control)}
      {'logo' in entry && (
        <LogoField
          asset={project.assets[(entry.logo as string | null) ?? '']}
          onChange={(asset) => update((p) => setEntryLogo(p, sectionId, entry.id, asset))}
        />
      )}
    </div>
  )
}
