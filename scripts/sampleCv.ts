import type { Project, Section } from '../src/model/schema'

const TEXTS = {
  es: {
    headline: 'Ingeniera de telecomunicación',
    city: 'Girona',
    summary: 'Me gusta que las redes funcionen y que quede escrito cómo.',
    organization: 'Redes del Ter',
    role: 'Técnica de redes en prácticas',
    bullet1: 'Documenté el cableado de dos sedes',
    bullet2: 'Automaticé las copias de los equipos',
    degree: 'Grado en Telecomunicación',
    school: 'Universidad de ejemplo',
    project: 'Estación meteorológica',
    projectBullet: 'Sensores que envían datos cada minuto',
    group1: 'Programación',
    group2: 'Redes',
    language1: 'Catalán',
    level1: 'Nativo',
    language2: 'Inglés',
  },
  ca: {
    headline: 'Enginyera de telecomunicació',
    city: 'Girona',
    summary: 'M’agrada que les xarxes funcionin i que quedi escrit com.',
    organization: 'Xarxes del Ter',
    role: 'Tècnica de xarxes en pràctiques',
    bullet1: 'Vaig documentar el cablejat de dues seus',
    bullet2: 'Vaig automatitzar les còpies dels equips',
    degree: 'Grau en Telecomunicació',
    school: 'Universitat d’exemple',
    project: 'Estació meteorològica',
    projectBullet: 'Sensors que envien dades cada minut',
    group1: 'Programació',
    group2: 'Xarxes',
    language1: 'Català',
    level1: 'Natiu',
    language2: 'Anglès',
  },
  en: {
    headline: 'Telecommunications engineer',
    city: 'Girona',
    summary: 'I like networks that work, with the how written down.',
    organization: 'Ter Networks',
    role: 'Network technician intern',
    bullet1: 'Documented the cabling of two sites',
    bullet2: 'Automated the device backups',
    degree: 'BSc in Telecommunications',
    school: 'Example University',
    project: 'Weather station',
    projectBullet: 'Sensors sending data every minute',
    group1: 'Programming',
    group2: 'Networks',
    language1: 'Catalan',
    level1: 'Native',
    language2: 'English',
  },
}

/** El CV inventado de las miniaturas que se ven antes de escribir nada. */
export function sampleCv(project: Project, lang: keyof typeof TEXTS): Project {
  const s = (key: keyof (typeof TEXTS)['es']) => TEXTS[lang][key]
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
    layout: {
      ...project.layout,
      blocks: [],
      photo: { assetId: null, visible: false, position: null },
    },
    assets: {},
  }
}
