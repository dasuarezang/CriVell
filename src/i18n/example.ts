// Datos inventados para ver una hoja llena mientras no hay cuestionario. Se borra con él.
import { createProject } from '../model/create'
import { projectSchema, type Project } from '../model/schema'

const period = (start: string, end: string) => ({ start, end, text: '' })

const ENTRIES: Record<string, unknown[]> = {
  experience: [
    {
      id: 'e1',
      organization: 'Redes Ejemplo',
      logo: null,
      location: 'Barcelona',
      roles: [
        {
          id: 'r1',
          title: 'Prácticas de redes',
          period: period('2025-02', 'present'),
          bullets: [
            'Documenté y revisé la configuración de los equipos de acceso.',
            'Preparé un script en Python para comprobar copias de seguridad cada noche.',
          ],
        },
      ],
      quote: null,
    },
  ],
  education: [
    {
      id: 'd1',
      degree: 'Grado en Ingeniería de Telecomunicación',
      school: 'Universidad Ejemplo',
      logo: null,
      period: period('2022-09', 'present'),
      details: 'Mención en sistemas de comunicación.',
      highlights: ['Matrícula de honor en Señales y Sistemas.'],
    },
  ],
  projects: [
    {
      id: 'p1',
      title: 'Filtro FIR para audio',
      period: period('2024', '2024'),
      tags: ['MATLAB', 'C'],
      bullets: ['Diseñé el filtro y lo probé en tiempo real sobre un microcontrolador.'],
      link: 'ejemplo.com/filtro',
    },
  ],
  skills: [
    { id: 's1', name: 'Programación', items: ['Python', 'C', 'MATLAB'] },
    { id: 's2', name: 'Redes', items: ['TCP/IP', 'VLAN', 'Linux'] },
  ],
  languages: [
    { id: 'l1', name: 'Catalán', level: 'Nativo' },
    { id: 'l2', name: 'Castellano', level: 'Nativo' },
    { id: 'l3', name: 'Inglés', level: 'B2' },
  ],
}

export function exampleProject(): Project {
  const empty = createProject('es')
  return projectSchema.parse({
    ...empty,
    header: {
      name: 'Júlia Soler',
      headline: 'Estudiante de Telecomunicación. Busco prácticas de redes.',
      location: 'Barcelona',
      email: 'julia.soler@ejemplo.com',
      phone: '600 000 000',
      links: [{ id: 'k1', label: 'Portafolio', url: 'ejemplo.com/julia' }],
    },
    sections: empty.sections.map((s) =>
      s.kind === 'summary'
        ? { ...s, text: 'Me interesan las redes y el procesado de señal. Aprendo rápido.' }
        : { ...s, entries: ENTRIES[s.kind] ?? [] },
    ),
  })
}
