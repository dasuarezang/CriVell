export const es = {
  language: {
    label: 'Idioma',
  },
  home: {
    example: 'Ver una hoja de ejemplo',
    undo: 'Deshacer',
    redo: 'Rehacer',
    nameLabel: '¿Cómo te llamas?',
    sectionsLabel: 'Apartados',
  },
  save: {
    loading: 'Abriendo tu CV…',
    failed: 'No se ha podido guardar el último cambio. Lo seguimos intentando.',
    ok: 'Se guarda solo en este navegador.',
    unavailable: 'Este navegador no deja guardar. Si cierras la pestaña, se pierde.',
    recovered: 'No se ha podido abrir tu CV anterior. Queda una copia guardada.',
    locked: 'No se ha podido abrir tu CV anterior. Para no borrarlo, no se guardan cambios.',
    newer:
      'Tu CV es de una versión más nueva de CriVell. Recarga la página; mientras, no se guarda.',
  },
  download: {
    button: 'Descargar PDF',
    failed: 'No se ha podido crear el PDF. Vuelve a intentarlo.',
    missing: 'Estos signos no salen en el PDF: {{signs}}',
    noReopen: 'Este PDF todavía no se puede volver a abrir en CriVell.',
  },
  sheet: {
    header: 'Tus datos',
    label: 'Tu hoja',
    emptyName: 'Tu nombre',
  },
  sections: {
    experience: 'Experiencia',
    education: 'Educación',
    projects: 'Proyectos',
  },
}

export type Dictionary = typeof es
