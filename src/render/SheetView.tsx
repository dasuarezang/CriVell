import { useTranslation } from 'react-i18next'
import { cvText } from '../i18n/cv'
import type { Project } from '../model/schema'
import { PAGE } from './grid'
import { layoutSheet, type Placed } from './layout'
import { measure, PT_TO_MM } from './measure'
import type { Item } from './types'

const FACE = {
  regular: {},
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
} as const

function Drawing({ item }: { item: Item }) {
  if (item.kind === 'line')
    return (
      <line
        x1={item.x1}
        y1={item.y1}
        x2={item.x2}
        y2={item.y2}
        stroke={item.color}
        strokeWidth={0.2}
      />
    )
  // los enlaces solo se activan en el PDF
  if (item.kind === 'link') return null
  return (
    <text
      x={item.x}
      y={item.y}
      fontSize={item.size * PT_TO_MM}
      fill={item.color}
      className="cv-text"
      {...FACE[item.font]}
    >
      {item.text}
    </text>
  )
}

export function SheetView({ project, label }: { project: Project; label: string }) {
  const { t } = useTranslation()
  const { header } = project
  const empty = [
    header.name,
    header.headline,
    header.location,
    header.email,
    header.phone,
    ...header.links.map((l) => l.label + l.url),
  ].every((value) => !value.trim())
  // el hueco del nombre solo existe en pantalla, nunca en el PDF
  const shown = empty ? { ...project, header: { ...header, name: t('sheet.emptyName') } } : project
  const { pages } = layoutSheet(shown, measure)

  const blockName = ({ sectionId }: Placed) => {
    const section = project.sections.find((s) => s.id === sectionId)
    if (!section) return t('sheet.header')
    if (section.title.trim()) return section.title
    return section.kind === 'custom' ? undefined : cvText[project.cvLanguage].titles[section.kind]
  }

  return (
    <section aria-label={label} className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {pages.map((blocks, page) => (
        <svg
          key={page}
          viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
          className="paper block h-auto w-full shadow-sheet"
        >
          {blocks.map((block) => (
            <g
              key={block.id}
              role="group"
              aria-label={blockName(block)}
              opacity={empty && block.sectionId === 'header' ? 0.55 : undefined}
            >
              {block.items.map((item, i) => (
                <Drawing key={i} item={item} />
              ))}
            </g>
          ))}
        </svg>
      ))}
    </section>
  )
}
