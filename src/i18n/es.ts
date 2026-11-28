export const es = {
  language: {
    label: 'Idioma',
  },
  home: {
    status: 'Esta hoja es una prueba: todavía no se puede descargar.',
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
  sheet: {
    label: 'Tu hoja',
    emptyName: 'Tu nombre',
  },
  sections: {
    experience: 'Experiencia',
    education: 'Educación',
    projects: 'Proyectos',
  },
  examples: {
    contact: 'julia.soler@ejemplo.com, Barcelona',
    experience: 'Prácticas de redes: documenté y revisé la configuración de los equipos.',
    education: 'Grado en Ingeniería de Telecomunicación.',
    projects: 'Implementé un filtro FIR en MATLAB para el proyecto de Señales.',
  },
}

export type Dictionary = typeof es
