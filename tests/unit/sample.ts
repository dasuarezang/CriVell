import { createProject } from '../../src/model/create'
import { projectSchema, type Project, type Section } from '../../src/model/schema'

const period = { start: '2024-02', end: 'present', text: '' }

/** Datos inventados con todos los campos rellenos. */
const ENTRIES: Record<string, unknown[]> = {
  experience: [
    {
      id: 'e1',
      organization: 'Redes Ficticias',
      logo: null,
      location: 'Girona',
      roles: [
        { id: 'r1', title: 'Técnica de redes', period, bullets: ['Documenté los equipos'] },
        {
          id: 'r2',
          title: 'Becaria',
          period: { start: '2022', end: '2023', text: '' },
          bullets: ['Cableé armarios'],
        },
      ],
      quote: { text: 'Resolutiva y clara', author: 'Persona Inventada', role: 'Jefa de equipo' },
    },
  ],
  volunteering: [
    {
      id: 'v1',
      organization: 'Club de radio',
      logo: null,
      location: 'Reus',
      roles: [{ id: 'r3', title: 'Tesorero', period, bullets: ['Llevé las cuentas'] }],
      quote: null,
    },
  ],
  education: [
    {
      id: 'd1',
      degree: 'Grado en Telecomunicación',
      school: 'Universidad Inventada',
      logo: null,
      period,
      details: 'Mención en sistemas',
      highlights: ['Matrícula en Señales'],
    },
  ],
  projects: [
    {
      id: 'p1',
      title: 'Filtro FIR',
      period,
      tags: ['MATLAB', 'VHDL'],
      bullets: ['Diseñé el filtro'],
      link: 'ejemplo.com/filtro',
    },
  ],
  skills: [{ id: 's1', name: 'Programación', items: ['Python', 'C'] }],
  languages: [{ id: 'l1', name: 'Inglés', level: 'Avanzado' }],
  certifications: [
    { id: 'c1', title: 'Certificado de redes', issuer: 'Academia Falsa', logo: null, date: '2025' },
  ],
  publications: [
    {
      id: 'u1',
      title: 'Antenas pequeñas',
      venue: 'Revista Falsa',
      date: '2025',
      link: 'a.example',
    },
  ],
  awards: [
    {
      id: 'a1',
      title: 'Primer premio',
      issuer: 'Feria',
      date: '2024',
      description: 'Al prototipo',
    },
  ],
}

export function sampleProject(): Project {
  const empty = createProject('es')
  return projectSchema.parse({
    ...empty,
    header: {
      name: 'Júlia Soler',
      headline: 'Ingeniera de telecomunicación',
      location: 'Barcelona',
      email: 'julia@ejemplo.com',
      phone: '600 000 000',
      links: [{ id: 'k1', label: 'Portafolio', url: 'ejemplo.com/julia' }],
    },
    sections: empty.sections.map((s) => ({
      ...s,
      visible: true,
      ...(s.kind === 'summary'
        ? { text: 'Busco prácticas de redes' }
        : { entries: ENTRIES[s.kind] ?? [] }),
    })) as Section[],
  })
}
