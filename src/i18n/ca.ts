import type { Dictionary } from './es'

export const ca: Dictionary = {
  language: {
    label: 'Idioma',
  },
  home: {
    status: 'Aquest full és una prova: encara no es pot baixar.',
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
  sheet: {
    label: 'El teu full',
    emptyName: 'El teu nom',
  },
  sections: {
    experience: 'Experiència',
    education: 'Formació',
    projects: 'Projectes',
  },
  examples: {
    contact: 'julia.soler@exemple.cat, Barcelona',
    experience: 'Pràctiques de xarxes: vaig documentar i revisar la configuració dels equips.',
    education: 'Grau en Enginyeria de Telecomunicació.',
    projects: 'Vaig implementar un filtre FIR en MATLAB per al projecte de Senyals.',
  },
}
