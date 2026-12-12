/** Project and academic details (spec title page and section 9.2). Metrics never live here. */

export const PROJECT = {
  shortName: 'EmotionLens',
  title: 'Multimodal Emotion Detection Using Facial Images and Text',
  university: 'Manav Rachna University',
  department: 'Dept. of CST',
  year: 2026,
  team: ['Drishti', 'Gunjan'],
  guide: 'Dr. Roshi Saxena',
  coAuthor: { name: 'Dr. Urmila Pilania', affiliation: 'MRU' },
  disclaimer: 'Research prototype for educational purposes. Not a medical or psychological diagnostic tool.',
} as const

export const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/face', label: 'Facial', end: false },
  { to: '/text', label: 'Text', end: false },
  { to: '/research', label: 'Research', end: false },
] as const
