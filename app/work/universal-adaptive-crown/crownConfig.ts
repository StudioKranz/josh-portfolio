export type CrownItem = {
  id: string
  label: string
  kind: 'Section' | 'Project' | 'Topic' | 'Note'
  progress: number
  details?: readonly string[]
  subdetails?: Readonly<Record<string, readonly string[]>>
}

export type Material = 'liquid' | 'silver' | 'titanium' | 'graphite' | 'frosted'
export type ClutchMode = 'momentary' | 'sustained'
export type CrownContext = 'idle' | 'reading' | 'discussion'
export type DetailGesture = 'tap' | 'pinch' | 'swipe'
export type GuidePreview = 'manual' | 'adjust' | 'pause'

export const detailGestureHints: Record<DetailGesture, string> = {
  tap: 'Tap the dial for details',
  pinch: 'Pinch out for details',
  swipe: 'Swipe left for details',
}

export const previewModeLabels = {
  compact: 'Compact Scroll',
  fine: 'Fine Scroll',
  labeled: 'Labeled Dial',
  detail: 'Detail Dial',
} as const

export type CrownPreviewMode = keyof typeof previewModeLabels

export type CrownSettings = {
  detailGesture: DetailGesture
  guidePreview: GuidePreview
  height: number
  compactHeight: number
  middleScale: number
  visibleFace: number
  dialZoom: number
  protrusion: number
  thickness: number
  angle: number
  transparency: number
  material: Material
  sensitivity: number
  acceleration: number
  threshold: number
  axisBias: number
  reach: number
  clutch: ClutchMode
  hold: number
  tolerance: number
  adaptive: boolean
  compactIdle: boolean
  compactTap: boolean
  compactPull: boolean
  compactSwipe: boolean
  slowScrollGrowth: boolean
  contextPrecision: boolean
  pinchHeight: boolean
  precisionHeight: number
}

export const defaultSettings: CrownSettings = {
  detailGesture: 'tap',
  guidePreview: 'adjust',
  height: 264,
  compactHeight: 74,
  middleScale: 2.8,
  visibleFace: 48,
  dialZoom: 1,
  protrusion: 14,
  thickness: 18,
  angle: 86,
  transparency: 38,
  material: 'liquid',
  sensitivity: 1,
  acceleration: 0.65,
  threshold: 7,
  axisBias: 1.25,
  reach: 94,
  clutch: 'momentary',
  hold: 420,
  tolerance: 1100,
  adaptive: true,
  compactIdle: true,
  compactTap: true,
  compactPull: true,
  compactSwipe: true,
  slowScrollGrowth: true,
  contextPrecision: true,
  pinchHeight: true,
  precisionHeight: 1,
}

export const maxDialZoom = 32
export const maxPrecisionHeight = 1.85
