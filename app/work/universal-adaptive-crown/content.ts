import type { CrownItem } from './crownConfig'

export const projects = [
  { id: 'monolith', title: 'Monolith', type: 'Art direction · 2026', image: '/images/crown-lab/monolith.webp', summary: 'A study in mass and negative space, told through sculptural architecture and an austere visual system.' },
  { id: 'signal', title: 'Signal Field', type: 'Digital experience · 2026', image: '/images/crown-lab/signal.webp', summary: 'An interactive field that gives a visual shape to interference, resonance, and the space between signals.' },
  { id: 'form', title: 'Form Study 03', type: 'Industrial design · 2025', image: '/images/crown-lab/form.webp', summary: 'A compact object study exploring how soft radii and a deliberately reduced set of controls invite touch.' },
] as const

export const checkpoints: readonly CrownItem[] = [
  { id: 'overview', label: 'Selected work', kind: 'Section', progress: 0 },
  { id: 'monolith', label: 'Monolith', kind: 'Project', progress: 0.2 },
  { id: 'signal', label: 'Signal Field', kind: 'Project', progress: 0.42 },
  { id: 'form', label: 'Form Study 03', kind: 'Project', progress: 0.64 },
  { id: 'process', label: 'Studio process', kind: 'Topic', progress: 0.83 },
  { id: 'notes', label: 'Review notes', kind: 'Note', progress: 1 },
]
