export const STUDENT_INTERESTS = [
  { value: 'technologie', label: 'Technologie' },
  { value: 'intelligence_artificielle', label: 'Intelligence artificielle' },
  { value: 'programmation', label: 'Programmation' },
  { value: 'entrepreneuriat', label: 'Entrepreneuriat' },
  { value: 'sport', label: 'Sport' },
  { value: 'arts_culture', label: 'Arts et culture' },
  { value: 'musique', label: 'Musique' },
  { value: 'benevolat', label: 'Bénévolat' },
  { value: 'photographie', label: 'Photographie' },
  { value: 'science', label: 'Science' },
]

const LABELS = Object.fromEntries(STUDENT_INTERESTS.map((item) => [item.value, item.label]))

export const interestLabel = (value) => LABELS[value] || value
