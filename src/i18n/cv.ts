// Textos que van dentro del CV, en el idioma del CV (no el de la web).
type Title =
  | 'summary'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'languages'
  | 'certifications'
  | 'publications'
  | 'volunteering'
  | 'awards'

type CvText = { titles: Record<Title, string>; months: string; present: string }

export const cvText: Record<'es' | 'ca' | 'en', CvText> = {
  es: {
    titles: {
      summary: 'Perfil',
      experience: 'Experiencia',
      education: 'Educación',
      projects: 'Proyectos',
      skills: 'Habilidades',
      languages: 'Idiomas',
      certifications: 'Certificaciones',
      publications: 'Publicaciones',
      volunteering: 'Voluntariado',
      awards: 'Premios',
    },
    months: 'ene. feb. mar. abr. may. jun. jul. ago. sept. oct. nov. dic.',
    present: 'actualidad',
  },
  ca: {
    titles: {
      summary: 'Perfil',
      experience: 'Experiència',
      education: 'Educació',
      projects: 'Projectes',
      skills: 'Habilitats',
      languages: 'Idiomes',
      certifications: 'Certificacions',
      publications: 'Publicacions',
      volunteering: 'Voluntariat',
      awards: 'Premis',
    },
    months: 'gen. febr. març abr. maig juny jul. ag. set. oct. nov. des.',
    present: 'actualitat',
  },
  en: {
    titles: {
      summary: 'Summary',
      experience: 'Experience',
      education: 'Education',
      projects: 'Projects',
      skills: 'Skills',
      languages: 'Languages',
      certifications: 'Certifications',
      publications: 'Publications',
      volunteering: 'Volunteering',
      awards: 'Awards',
    },
    months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
    present: 'Present',
  },
}
