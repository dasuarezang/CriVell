import type { Dictionary } from './es'

export const ca: Dictionary = {
  language: {
    label: 'Idioma',
  },
  home: {
    example: 'Veure un full d’exemple',
    undo: 'Desfés',
    redo: 'Refés',
    nameLabel: 'Com et dius?',
    sectionsLabel: 'Apartats',
  },
  save: {
    loading: 'S’està obrint el teu CV…',
    failed: 'No s’ha pogut desar l’últim canvi. Ho continuem provant.',
    ok: 'Es desa sol en aquest navegador.',
    unavailable: 'Aquest navegador no deixa desar. Si tanques la pestanya, es perd.',
    recovered: 'No s’ha pogut obrir el teu CV anterior. En queda una còpia desada.',
    locked: 'No s’ha pogut obrir el teu CV anterior. Per no esborrar-lo, no es desen canvis.',
    newer:
      'El teu CV és d’una versió més nova de CriVell. Recarrega la pàgina; mentrestant, no es desa.',
  },
  download: {
    button: 'Baixar PDF',
    failed: 'No s’ha pogut crear el PDF. Torna-ho a provar.',
    missing: 'Aquests signes no surten al PDF: {{signs}}',
    noReopen: 'Aquest PDF encara no es pot tornar a obrir a CriVell.',
  },
  sheet: {
    header: 'Les teves dades',
    label: 'El teu full',
    emptyName: 'El teu nom',
  },
  sections: {
    experience: 'Experiència',
    education: 'Formació',
    projects: 'Projectes',
  },
}
