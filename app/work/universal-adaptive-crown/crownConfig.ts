export type CrownItem = {
  id: string
  label: string
  kind: 'Section' | 'Project' | 'Topic' | 'Note'
  progress: number
}

export type Material = 'liquid' | 'silver' | 'titanium' | 'graphite' | 'frosted'
export type ClutchMode = 'momentary' | 'sustained'
export type CrownContext = 'idle' | 'reading' | 'discussion'

export type CrownSettings = {
  height: number
  compactHeight: number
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
}

export const defaultSettings: CrownSettings = {
  height: 264,
  compactHeight: 56,
  protrusion: 28,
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
}
