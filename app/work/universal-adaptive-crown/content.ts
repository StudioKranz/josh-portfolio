import type { CrownItem } from './crownConfig'

export const projects = [
  { id: 'monolith', title: 'Monolith', type: 'Art direction · 2026', image: '/images/crown-lab/monolith.webp', summary: 'A study in mass and negative space, told through sculptural architecture and an austere visual system.' },
  { id: 'signal', title: 'Signal Field', type: 'Digital experience · 2026', image: '/images/crown-lab/signal.webp', summary: 'An interactive field that gives a visual shape to interference, resonance, and the space between signals.' },
  { id: 'form', title: 'Form Study 03', type: 'Industrial design · 2025', image: '/images/crown-lab/form.webp', summary: 'A compact object study exploring how soft radii and a deliberately reduced set of controls invite touch.' },
] as const

export const checkpoints: readonly CrownItem[] = [
  { id: 'overview', label: 'Selected work', kind: 'Section', progress: 0, details: ['Introduction', 'Project index', 'Archive'], subdetails: { Introduction: ['Studio focus', 'Selected work'], 'Project index': ['Art direction', 'Industrial design'] } },
  { id: 'monolith', label: 'Monolith', kind: 'Project', progress: 0.2, details: ['Material', 'Brutalism', 'Contact sheet'], subdetails: { Material: ['Surface texture', 'Reflections'], Brutalism: ['Mass', 'Negative space'] } },
  { id: 'signal', label: 'Signal Field', kind: 'Project', progress: 0.42, details: ['Interference', 'Resonance', 'Installation'], subdetails: { Interference: ['Overlapping waves', 'Phase shifts'], Resonance: ['Peaks', 'Decay'] } },
  { id: 'form', label: 'Form Study 03', kind: 'Project', progress: 0.64, details: ['Proportions', 'Controls', 'Finish'], subdetails: { Proportions: ['Profile', 'Edge radius'], Controls: ['Travel', 'Grip'] } },
  { id: 'process', label: 'Studio process', kind: 'Topic', progress: 0.83, details: ['Drafts', 'Testing', 'Iteration'], subdetails: { Testing: ['Touch', 'Pointer'], Iteration: ['Geometry', 'Motion'] } },
  { id: 'notes', label: 'Review notes', kind: 'Note', progress: 1 },
]

const sampleVisits = [
  { id: 'iphone-product', label: 'iPhone product page', daysAgo: 0, topics: ['iphone', 'apple'], summary: 'The current sample tab. Product specifications, camera features, and design.', details: ['Camera', 'Display', 'Specifications'] },
  { id: 'museum-tickets', label: 'Museum tickets', daysAgo: 1, topics: ['travel', 'museum'], summary: 'Tickets for a weekend visit.', details: [] },
  { id: 'iphone-review', label: 'iPhone camera review', daysAgo: 2, topics: ['iphone', 'photography'], summary: 'A review from two days ago that covers the same phone’s low-light performance and lenses.', details: ['Low light', 'Lens tests', 'Video'] },
  { id: 'iphone-comparison', label: 'iPhone model comparison', daysAgo: 3, topics: ['iphone', 'apple'], summary: 'A comparison of display sizes, battery life, and storage options.', details: ['Display', 'Battery', 'Storage'] },
  { id: 'airpods-listening', label: 'Headphone listening notes', daysAgo: 4, topics: ['headphones', 'apple'], summary: 'A listening session with a different Apple product.', details: [] },
  { id: 'headphone-fit', label: 'Over-ear fit and comfort', daysAgo: 5, topics: ['headphones', 'design'], summary: 'A comparison of cup shape, fit, and long-session comfort.', details: ['Cup shape', 'Clamp', 'Padding'] },
  { id: 'headphone-noise', label: 'Noise cancellation test', daysAgo: 8, topics: ['headphones', 'audio'], summary: 'Listening notes from a train ride and a quiet room.', details: ['Train', 'Room', 'Transparency'] },
  { id: 'headphone-controls', label: 'Headphone controls study', daysAgo: 12, topics: ['headphones', 'design'], summary: 'A design note about finding the volume dial by touch.', details: ['Volume', 'Detents', 'Grip'] },
  { id: 'iphone-repair', label: 'iPhone repair guide', daysAgo: 5, topics: ['iphone', 'repair'], summary: 'A bookmarked repair guide with battery and display replacement notes.', details: ['Parts', 'Battery', 'Display'] },
  { id: 'iphone-photos', label: 'Shooting portraits on iPhone', daysAgo: 7, topics: ['iphone', 'photography'], summary: 'A guide to portrait lighting, focal length, and editing.', details: ['Lighting', 'Lenses', 'Editing'] },
  { id: 'iphone-notes', label: 'iPhone research notes', daysAgo: 10, topics: ['iphone', 'research'], summary: 'Earlier reading notes on the same device.', details: [] },
]

// Sample headings used as the detail dial moves from a visit to its topics and finer notes.
const historySubdetails: Record<string, Record<string, readonly string[]>> = {
  'iphone-product': {
    Camera: ['Focal lengths', 'Portrait mode'],
    Display: ['Panel brightness', 'Refresh rate'],
    Specifications: ['Chipset', 'Dimensions'],
  },
  'iphone-review': {
    'Low light': ['Shadow detail', 'Highlight roll-off'],
    'Lens tests': ['Main lens', 'Telephoto lens'],
    Video: ['Stabilization', 'Motion blur'],
  },
  'iphone-comparison': {
    Display: ['Screen sizes', 'Peak brightness'],
    Battery: ['Playback time', 'Charging'],
    Storage: ['Base capacity', 'Upgrade options'],
  },
  'iphone-repair': { Parts: ['Tools', 'Adhesives'], Battery: ['Removal', 'Calibration'], Display: ['Connectors', 'Resealing'] },
  'iphone-photos': { Lighting: ['Window light', 'Fill'], Lenses: ['Perspective', 'Working distance'], Editing: ['Contrast', 'Skin tones'] },
  'headphone-fit': { 'Cup shape': ['Clearance', 'Seal'], Clamp: ['Pressure', 'Long sessions'], Padding: ['Foam', 'Fabric'] },
  'headphone-noise': { Train: ['Low rumble', 'Announcements'], Room: ['Ventilation', 'Speech'], Transparency: ['Voices', 'Wind'] },
  'headphone-controls': { Volume: ['Reach', 'Sensitivity'], Detents: ['Spacing', 'Resistance'], Grip: ['Texture', 'Finger clearance'] },
}

export const historyTabs = ['iphone-product', 'airpods-listening'] as const
export type HistoryTab = typeof historyTabs[number]

function groupHistory(tab: HistoryTab) {
  const current = sampleVisits.find(visit => visit.id === tab)!
  const topic = current.topics[0]
  const visits = [current, ...sampleVisits
    .filter(visit => visit.id !== tab && visit.topics.includes(topic))
    .sort((a, b) => a.daysAgo - b.daysAgo)]
  const checkpoints: CrownItem[] = visits.map((visit, index) => ({
    id: visit.id,
    label: visit.label,
    kind: index === 0 ? 'Section' : 'Topic',
    progress: index / Math.max(1, visits.length - 1),
    details: visit.details,
    subdetails: historySubdetails[visit.id],
  }))
  return { label: current.label, topic, visits, checkpoints }
}

export const historyGroups = {
  'iphone-product': groupHistory('iphone-product'),
  'airpods-listening': groupHistory('airpods-listening'),
}

export function resolveHistoryTab(history: string | null | undefined, tab: string | null | undefined): HistoryTab | null {
  if (history !== '1') return null
  return tab === 'airpods-listening' ? tab : 'iphone-product'
}

export function resolveGuide(guide: string | null | undefined, historyTab: HistoryTab | null) {
  return guide === '1' || (guide !== '0' && historyTab === null)
}
