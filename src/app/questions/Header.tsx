import { useTranslation } from 'react-i18next'
import { Button, TextField } from '../../design'
import { newId } from '../../model/ids'
import { setHeader, setLinks } from '../../model/operations'
import type { QuestionProps } from './types'

type Key = 'name' | 'headline' | 'email' | 'phone' | 'location'

function HeaderField({
  project,
  update,
  name,
  ...props
}: Pick<QuestionProps, 'project' | 'update'> &
  Omit<React.ComponentProps<typeof TextField>, 'value' | 'onChange'> & { name: Key }) {
  return (
    <TextField
      {...props}
      value={project.header[name]}
      onChange={(value) => update((p) => setHeader(p, { [name]: value }), `header.${name}`)}
    />
  )
}

export function Name(props: QuestionProps) {
  const { t } = useTranslation()
  return <HeaderField {...props} name="name" label={t('field.name')} autoComplete="name" />
}

export function Headline(props: QuestionProps) {
  const { t } = useTranslation()
  return (
    <HeaderField
      {...props}
      name="headline"
      label={t('field.headline')}
      placeholder={t('field.headlineExample')}
    />
  )
}

export function Contact(props: QuestionProps) {
  const { t } = useTranslation()
  return (
    <>
      <HeaderField
        {...props}
        name="email"
        label={t('field.email')}
        type="email"
        autoComplete="email"
      />
      <HeaderField {...props} name="phone" label={t('field.phone')} type="tel" autoComplete="tel" />
      <HeaderField
        {...props}
        name="location"
        label={t('field.location')}
        hint={t('field.locationHint')}
      />
    </>
  )
}

export function Links({ project, update }: QuestionProps) {
  const { t } = useTranslation()
  const { links } = project.header
  const change = (id: string, key: 'label' | 'url', value: string) =>
    update(
      (p) =>
        setLinks(
          p,
          p.header.links.map((l) => (l.id === id ? { ...l, [key]: value } : l)),
        ),
      `link.${id}.${key}`,
    )

  return (
    <>
      {links.map((link, i) => (
        <div key={link.id} className="flex flex-col gap-3 border-l-2 border-edge pl-3">
          <TextField
            label={t('field.linkLabel')}
            value={link.label}
            onChange={(value) => change(link.id, 'label', value)}
            placeholder={t('field.linkExample')}
          />
          <TextField
            label={t('field.linkUrl')}
            value={link.url}
            onChange={(value) => change(link.id, 'url', value)}
            placeholder="linkedin.com/in/…"
            type="url"
          />
          <button
            type="button"
            className="min-h-11 cursor-pointer self-start underline"
            onClick={() =>
              update((p) =>
                setLinks(
                  p,
                  p.header.links.filter((l) => l.id !== link.id),
                ),
              )
            }
          >
            {t('field.removeLink', { n: i + 1 })}
          </button>
        </div>
      ))}
      <Button
        variant="secondary"
        className="self-start"
        onClick={() =>
          update((p) => setLinks(p, [...p.header.links, { id: newId(), label: '', url: '' }]))
        }
      >
        {t('field.addLink')}
      </Button>
    </>
  )
}
