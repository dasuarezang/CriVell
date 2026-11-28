import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cvText } from '../i18n/cv'
import type { Project } from '../model/schema'
import { FACES } from './fonts'
import { PAGE } from './grid'
import { layoutSheet, withNamePlaceholder, type Placed } from './layout'
import { measure, PT_TO_MM } from './measure'
import type { Item } from './types'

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
  const face = FACES[item.font]
  return (
    <text
      x={item.x}
      y={item.y}
      fontSize={item.size * PT_TO_MM}
      // hay sistemas que redondean el ancho de cada letra: se fija el mismo que tendrá en el PDF
      textLength={measure(item.text, item.font, item.size)}
      fill={item.color}
      className="cv-text"
      fontFamily={face.family}
      fontWeight={face.bold ? 700 : undefined}
      fontStyle={face.italic ? 'italic' : undefined}
    >
      {item.text}
    </text>
  )
}

type Props = {
  project: Project
  label: string
  /** Lo que se pone encima de cada hoja, como los controles del editor. */
  overlay?: (blocks: Placed[], page: number) => ReactNode
}

export function SheetView({ project, label, overlay }: Props) {
  const { t } = useTranslation()
  // el hueco del nombre solo existe en pantalla, nunca en el PDF
  const shown = withNamePlaceholder(project, t('sheet.emptyName'))
  const empty = shown !== project
  const { pages, photo } = layoutSheet(shown, measure)
  const asset = project.assets[project.layout.photo.assetId ?? '']

  const blockName = ({ sectionId }: Placed) => {
    const section = project.sections.find((s) => s.id === sectionId)
    if (!section) return t('sheet.header')
    if (section.title.trim()) return section.title
    return section.kind === 'custom' ? undefined : cvText[project.cvLanguage].titles[section.kind]
  }

  return (
    <section aria-label={label} className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {pages.map((blocks, page) => (
        <div key={page} data-page className="relative">
          <svg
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
            {asset && photo?.page === page && (
              <image
                role="img"
                aria-label={t('photo.alt')}
                href={`data:${asset.mime};base64,${asset.data}`}
                x={photo.x}
                y={photo.y}
                width={photo.w}
                height={photo.h}
                preserveAspectRatio="none"
                transform={`rotate(${photo.rotation} ${photo.x + photo.w / 2} ${photo.y + photo.h / 2})`}
              />
            )}
          </svg>
          {overlay?.(blocks, page)}
        </div>
      ))}
    </section>
  )
}
