import type { TFunction } from 'i18next'
import type { Project, Section } from '../../model/schema'

/** Un CV inventado para ver cómo queda cada hoja antes de escribir nada. */
export function sampleCv(project: Project, t: TFunction): Project {
  const s = (key: string) => t(`template.sample.${key}`)
  const period = { start: '2024-02', end: 'present', text: '' }
  const entries: Record<string, unknown[]> = {
    experience: [
      {
        id: 'e',
        organization: s('organization'),
        logo: null,
        location: s('city'),
        roles: [{ id: 'r', title: s('role'), period, bullets: [s('bullet1'), s('bullet2')] }],
        quote: null,
      },
    ],
    education: [
      {
        id: 'd',
        degree: s('degree'),
        school: s('school'),
        logo: null,
        period: { start: '2021', end: '2025', text: '' },
        details: '',
        highlights: [],
      },
    ],
    projects: [
      {
        id: 'p',
        title: s('project'),
        period: { start: '2025', end: '', text: '' },
        tags: ['Python', 'Linux', 'MQTT'],
        bullets: [s('projectBullet')],
        link: '',
      },
    ],
    skills: [
      { id: 's1', name: s('group1'), items: ['Python', 'C', 'SQL'] },
      { id: 's2', name: s('group2'), items: ['TCP/IP', 'VLAN'] },
    ],
    languages: [
      { id: 'l1', name: s('language1'), level: s('level1') },
      { id: 'l2', name: s('language2'), level: 'B2' },
    ],
  }

  return {
    ...project,
    header: {
      name: 'Laia Ferrer',
      headline: s('headline'),
      location: s('city'),
      email: 'laia@ejemplo.com',
      phone: '600 000 000',
      links: [],
    },
    sections: project.sections.map((section) => ({
      ...section,
      title: '',
      visible: section.kind === 'summary' || section.kind in entries,
      ...(section.kind === 'summary'
        ? { text: s('summary') }
        : { entries: entries[section.kind] ?? [] }),
    })) as Section[],
    layout: { blocks: [], photo: { assetId: null, visible: false, position: null } },
    assets: {},
  }
}
