import type { Dictionary } from './es'

export const en: Dictionary = {
  language: {
    label: 'Language',
  },
  home: {
    example: 'See an example page',
    undo: 'Undo',
    redo: 'Redo',
    nameLabel: 'What is your name?',
    sectionsLabel: 'Sections',
  },
  save: {
    loading: 'Opening your CV…',
    failed: 'The last change could not be saved. Still trying.',
    ok: 'Saved automatically in this browser.',
    unavailable: 'This browser does not allow saving. If you close the tab, it is lost.',
    recovered: 'Your previous CV could not be opened. A copy has been kept.',
    locked: 'Your previous CV could not be opened. To avoid erasing it, changes are not saved.',
    newer:
      'Your CV is from a newer version of CriVell. Reload the page; until then nothing is saved.',
  },
  download: {
    button: 'Download PDF',
    failed: 'The PDF could not be created. Please try again.',
    missing: 'These characters will not appear in the PDF: {{signs}}',
    noReopen: 'This PDF cannot be reopened in CriVell yet.',
  },
  sheet: {
    header: 'Your details',
    label: 'Your page',
    emptyName: 'Your name',
  },
  sections: {
    experience: 'Experience',
    education: 'Education',
    projects: 'Projects',
  },
}
