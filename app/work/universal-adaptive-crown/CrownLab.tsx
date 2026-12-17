"use client"

import Link from "next/link"
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowDown, ArrowDownUp, ArrowLeftRight, ArrowUpRight, BookOpen, Circle, Download, Focus, Layers2,
  Layers3, List, Maximize, Minimize, Moon, RotateCcw, Save, SlidersHorizontal, Sun, X,
} from 'lucide-react'
import { AdaptiveCrown } from './AdaptiveCrown'
import { checkpoints, historyGroups, historyTabs, projects, resolveGuide, resolveHistoryTab } from './content'
import type { HistoryTab } from './content'
import { defaultSettings, maxDialZoom, maxPrecisionHeight, previewModeLabels } from './crownConfig'
import type { CrownItem, CrownPreviewMode, CrownSettings, DetailGesture, GuidePreview, Material } from './crownConfig'
import { settingPreviewModes, tuningExplanations } from './tuningGuide'
import './styles.css'

type NumericSetting = { [K in keyof CrownSettings]: CrownSettings[K] extends number ? K : never }[keyof CrownSettings]
type Slider = { key: NumericSetting; label: string; min: number; max: number; step?: number; unit?: string }
const geometry: Slider[] = [
  { key: 'height', label: 'Crown height', min: 140, max: 330, unit: ' px' },
  { key: 'compactHeight', label: 'Compact height', min: 42, max: 80, unit: ' px' },
  { key: 'protrusion', label: 'Resting protrusion', min: 8, max: 64, unit: ' px' },
  { key: 'thickness', label: 'Rim thickness', min: 6, max: 36, unit: ' px' },
  { key: 'angle', label: 'Resting rotation', min: 48, max: 89, unit: '°' },
]
const transparency: Slider = { key: 'transparency', label: 'Transparency', min: 0, max: 85, unit: '%' }
const closeup: Slider[] = [
  { key: 'middleScale', label: 'Middle wheel size', min: 1.6, max: 4.2, step: 0.1, unit: '×' },
  { key: 'visibleFace', label: 'Visible face width', min: 14, max: 72, unit: '%' },
  { key: 'dialZoom', label: 'Detail zoom', min: 1, max: maxDialZoom, step: 0.05, unit: '×' },
]
const motion: Slider[] = [
  { key: 'precisionHeight', label: 'Vertical Crown stretch', min: 1, max: maxPrecisionHeight, step: 0.05, unit: '×' },
  { key: 'sensitivity', label: 'Scroll sensitivity', min: 0.25, max: 3, step: 0.05, unit: '×' },
  { key: 'acceleration', label: 'Scroll acceleration', min: 0, max: 1.5, step: 0.05, unit: '×' },
  { key: 'threshold', label: 'Gesture threshold', min: 2, max: 28, unit: ' px' },
  { key: 'axisBias', label: 'Axis lock bias', min: 1, max: 2, step: 0.05, unit: '×' },
  { key: 'reach', label: 'Vertical hit area', min: 36, max: 100, unit: '%' },
]
const clutch: Slider[] = [
  { key: 'hold', label: 'Long-press duration', min: 180, max: 1100, step: 20, unit: ' ms' },
  { key: 'tolerance', label: 'Release tolerance', min: 300, max: 3000, step: 50, unit: ' ms' },
]
const materials: Record<Material, string> = {
  liquid: 'Liquid Glass',
  silver: 'Polished Silver',
  titanium: 'Titanium',
  graphite: 'Graphite',
  frosted: 'Frosted Glass',
}
const savedKey = 'studio-kranz-crown-settings-v1'
const themeKey = 'studio-kranz-crown-theme'
const historyTitle = 'Contextual Browsing History'
type Theme = 'light' | 'dark'
const tabs = ['Geometry', 'Dial', 'Motion', 'Clutch'] as const
const compactGestures = [
  ['compactTap', 'Tap to change Crown size'],
  ['compactPull', 'Short pull left to expand'],
  ['compactSwipe', 'Swipe right to compact'],
  ['slowScrollGrowth', 'Grow during slow scrolling'],
] as const

type BooleanSetting = { [K in keyof CrownSettings]: CrownSettings[K] extends boolean ? K : never }[keyof CrownSettings]
type GuideField = Slider | { key: BooleanSetting | 'material' | 'clutch' | 'detailGesture'; label: string }

const guideGroups: { label: typeof tabs[number]; fields: GuideField[] }[] = [
  { label: 'Geometry', fields: [...geometry,
    { key: 'compactIdle', label: 'Compact Crown when idle' },
    { key: 'material', label: 'Finish' }, transparency,
    { key: 'adaptive', label: 'Adaptive appearance' },
  ] },
  { label: 'Dial', fields: [...closeup, { key: 'detailGesture', label: 'Detail Dial gesture' }] },
  { label: 'Motion', fields: [
    ...compactGestures.map(([key, label]) => ({ key, label })),
    { key: 'pinchHeight', label: 'Pinch to stretch Crown' },
    ...motion, { key: 'contextPrecision', label: 'Contextual precision' },
  ] },
  { label: 'Clutch', fields: [{ key: 'clutch', label: 'Clutch mode' }, ...clutch] },
]

const guideFields = guideGroups.flatMap(({ label, fields }) =>
  fields.map(field => ({ ...field, category: label })))
const guideCheckpoints: CrownItem[] = guideGroups.map(({ label, fields }) => ({
  id: fields[0].key, label, kind: 'Section',
  progress: guideFields.findIndex(field => field.key === fields[0].key) / (guideFields.length - 1),
}))

const guideDetailMarks: CrownItem[] = guideGroups.flatMap(({ label, fields }) => [
  { id: `category-${label}`, label, kind: 'Section' as const },
  ...fields.map(field => {
    const { key, label } = field
    const item = { id: key, label, kind: 'Note' as const }
    if ('min' in field) {
      const unit = field.unit ?? ''
      return { ...item, details: [`Default ${defaultSettings[key]}${unit}`, 'Range'],
        subdetails: { Range: [`Minimum ${field.min}${unit}`, `Maximum ${field.max}${unit}`] } }
    }
    if (key === 'detailGesture') return { ...item, details: ['Tap', 'Pinch out', 'Swipe left'] }
    if (key === 'material') return { ...item, details: Object.values(materials) }
    if (key === 'clutch') return { ...item, details: ['Momentary', 'Sustained'] }
    return { ...item, details: [defaultSettings[key] ? 'On by default' : 'Off by default'] }
  }),
]).map((item, index, marks) => ({ ...item, progress: index / (marks.length - 1) }))

const guideSubsections = guideDetailMarks.filter(item => item.kind === 'Note')

const crownViews = [
  { id: 'portfolio', label: 'Portfolio', kind: 'Section', progress: 0 },
  { id: 'history', label: 'Browsing History', kind: 'Topic', progress: 0.5 },
  { id: 'guide', label: 'Tuning Guide', kind: 'Note', progress: 1 },
] as const satisfies readonly CrownItem[]

function TuningSlider({ field, value, change, disabled = false, hideLabel = false, describedBy }: {
  field: Slider
  value: number
  change: (value: number) => void
  disabled?: boolean
  hideLabel?: boolean
  describedBy?: string
}) {
  const id = useId()
  const { label, min, max, step = 1, unit = '' } = field
  const display = step < 1 ? value.toFixed(2) : value

  return <label className="range" htmlFor={id}>
    <span><span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
      {hideLabel && <span aria-hidden="true">Current value</span>}
      <output aria-hidden="true">{display}{unit}</output>
    </span>
    <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled}
      aria-describedby={describedBy} aria-valuetext={`${display}${unit}`}
      style={{ '--range-fill': `${(value - min) / (max - min) * 100}%` } as CSSProperties}
      onChange={event => change(Number(event.target.value))} />
  </label>
}

const gestureOptions: Record<DetailGesture, string> = {
  tap: 'Tap', pinch: 'Pinch out', swipe: 'Swipe left',
}
const previewOptions: Record<GuidePreview, string> = {
  manual: 'Manual', adjust: 'On adjustment', pause: 'On pause',
}

function DetailGestureChoice({ value, change, description }: {
  value: DetailGesture
  change: (value: DetailGesture) => void
  description?: string
}) {
  return <div className="detail-gesture-options" role="group" aria-label="Detail Dial gesture" aria-describedby={description}>
    {(Object.keys(gestureOptions) as DetailGesture[]).map(gesture =>
      <button type="button" className="button" key={gesture} aria-pressed={value === gesture}
        onClick={() => change(gesture)}>{gestureOptions[gesture]}</button>)}
  </div>
}

function GuidePreviewChoice({ value, change, className }: {
  value: GuidePreview
  change: (value: GuidePreview) => void
  className?: string
}) {
  return <label className={className}>
    <span>Crown preview</span>
    <select value={value} onChange={event => change(event.target.value as GuidePreview)}>
      {Object.entries(previewOptions).map(([option, label]) => <option value={option} key={option}>{label}</option>)}
    </select>
  </label>
}

function GuideControl({ field, settings, change, description }: {
  field: GuideField
  settings: CrownSettings
  change: (settings: CrownSettings) => void
  description: string
}) {
  if ('min' in field) {
    return <TuningSlider field={field} value={settings[field.key]} hideLabel describedBy={description}
      disabled={field.key === 'precisionHeight' && !settings.pinchHeight}
      change={value => change({ ...settings, [field.key]: value })} />
  }
  const { key } = field
  if (key === 'detailGesture') return <DetailGestureChoice value={settings.detailGesture} description={description}
    change={detailGesture => change({ ...settings, detailGesture })} />
  if (key === 'material' || key === 'clutch') {
    const options = key === 'material' ? materials : { momentary: 'Momentary', sustained: 'Sustained' }
    return <label className="select-label"><span className="sr-only">{field.label}</span>
      <select aria-describedby={description}
      value={settings[key]} onChange={event => change({ ...settings, [key]: event.target.value })}>
        {Object.entries(options).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
      {key === 'material' && <span className="finish-swatch" data-material={settings.material} aria-hidden="true" />}
    </label>
  }
  return <label className="switch-label">
    <span className="sr-only">{field.label}</span>
    <span aria-hidden="true">{settings[key] ? 'On' : 'Off'}</span>
    <input type="checkbox" aria-describedby={description}
      checked={settings[key]} onChange={event => change({ ...settings, [key]: event.target.checked })} />
  </label>
}

export function readSettings(): CrownSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(savedKey) ?? '{}')
    const settings = { ...defaultSettings }
    for (const { key, min, max } of [...geometry, transparency, ...closeup, ...motion, ...clutch]) {
      if (typeof saved[key] === 'number' && Number.isFinite(saved[key])) {
        settings[key] = Math.max(min, Math.min(max, saved[key]))
      }
    }
    if (Object.hasOwn(gestureOptions, saved.detailGesture)) settings.detailGesture = saved.detailGesture
    if (Object.hasOwn(previewOptions, saved.guidePreview)) settings.guidePreview = saved.guidePreview
    if (Object.hasOwn(materials, saved.material)) settings.material = saved.material
    if (saved.clutch === 'momentary' || saved.clutch === 'sustained') settings.clutch = saved.clutch
    if (typeof saved.adaptive === 'boolean') settings.adaptive = saved.adaptive
    if (typeof saved.compactIdle === 'boolean') settings.compactIdle = saved.compactIdle
    for (const [key] of compactGestures) {
      if (typeof saved[key] === 'boolean') settings[key] = saved[key]
    }
    if (typeof saved.contextPrecision === 'boolean') settings.contextPrecision = saved.contextPrecision
    if (typeof saved.pinchHeight === 'boolean') settings.pinchHeight = saved.pinchHeight
    return settings
  } catch {
    return defaultSettings
  }
}

export function Tuning({ settings, change, hidden, dismiss, showCompactGestures = false, showGuidePreview = false }: {
  settings: CrownSettings
  change: (value: CrownSettings) => void
  hidden: boolean
  showCompactGestures?: boolean
  showGuidePreview?: boolean
  dismiss?: () => void
}) {
  const [tab, setTab] = useState<typeof tabs[number]>('Geometry')
  const [message, setMessage] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const drawerOpen = Boolean(dismiss) && !hidden

  useEffect(() => {
    if (drawerOpen) heading.current?.focus({ preventScroll: true })
  }, [drawerOpen])

  const update = <K extends keyof CrownSettings>(key: K, value: CrownSettings[K]) => {
    change({ ...settings, [key]: value })
    setMessage('')
  }

  function save() {
    try {
      localStorage.setItem(savedKey, JSON.stringify(settings))
      setMessage('Settings saved on this device.')
    } catch {
      setMessage('Storage is unavailable. Export settings to keep a copy.')
    }
  }

  function download() {
    const file = new Blob([JSON.stringify({ version: 1, ...settings }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = 'studio-kranz-crown-settings.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('Settings exported.')
  }

  function slider(field: Slider, disabled = false) {
    return <TuningSlider key={field.key} field={field} value={settings[field.key]} disabled={disabled}
      change={value => update(field.key, value)} />
  }

  return <aside className="tuning panel" id="live-tuning" aria-labelledby="tuning-title" hidden={hidden}
    onKeyDown={event => { if (event.key === 'Escape') dismiss?.() }}>
    <div className="tuning-heading">
      <span className="tuning-icon"><SlidersHorizontal size={17} /></span>
      <div><h2 id="tuning-title" ref={heading} tabIndex={drawerOpen ? -1 : undefined}>Live tuning</h2><p>Changes apply to the dial immediately.</p></div>
      <button className="reset icon-button" title="Reset tuning" aria-label="Reset tuning" onClick={() => { change(defaultSettings); setMessage('Defaults restored.') }}><RotateCcw size={16} /></button>
      {dismiss && <button className="icon-button" aria-label="Close live tuning" onClick={dismiss}><X size={17} /></button>}
    </div>
    <div className="tuning-tabs" role="tablist" aria-label="Tuning categories">
      {tabs.map((name, index) => <button role="tab" key={name} id={`tab-${name}`} aria-controls={`settings-${name}`} aria-selected={tab === name}
        tabIndex={tab === name ? 0 : -1} onClick={() => setTab(name)} onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
          setTab(tabs[next])
          document.getElementById(`tab-${tabs[next]}`)?.focus()
        }}>{name}</button>)}
    </div>
    {tabs.map(name => <div key={name} role="tabpanel" className="tuning-fields" id={`settings-${name}`} aria-labelledby={`tab-${name}`} hidden={tab !== name}>
      {name === 'Geometry' && <>
        {geometry.map(field => slider(field))}
        <label className="switch-label"><span>Compact Crown when idle</span><input type="checkbox" checked={settings.compactIdle} onChange={event => update('compactIdle', event.target.checked)} /></label>
        {!showCompactGestures && <p className="tuning-note">Drag quickly to cover more of the page. Slow down for a larger Crown and finer control. The Crown tucks away after release when idle compaction is on.</p>}
        <div className="tuning-divider"><Layers3 size={14} /><span>MATERIAL</span></div>
        <label className="select-label"><span>Finish</span><select value={settings.material} onChange={event => update('material', event.target.value as Material)}>
          {Object.entries(materials).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        {slider(transparency)}
        <label className="switch-label"><span>Adaptive appearance</span><input type="checkbox" checked={settings.adaptive} onChange={event => update('adaptive', event.target.checked)} /></label>
      </>}
      {name === 'Dial' && <>
        {closeup.map(field => slider(field))}
        <p className="tuning-note">Open the Detail Dial with</p>
        <DetailGestureChoice value={settings.detailGesture} change={value => update('detailGesture', value)} />
        {showGuidePreview && <GuidePreviewChoice className="select-label" value={settings.guidePreview}
          change={value => update('guidePreview', value)} />}
        <p className="tuning-note">On the Detail Dial, pinch out or use the zoom buttons to reveal finer marks.</p>
      </>}
      {name === 'Motion' && <>
        {showCompactGestures && compactGestures.map(([key, label]) =>
          <label className="switch-label" key={key}>
            <span>{label}</span>
            <input type="checkbox" checked={settings[key]} onChange={event => update(key, event.target.checked)} />
          </label>
        )}
        {showCompactGestures && <p className="tuning-note">A short pull left holds the Crown open for fine scrolling. With slow-scroll growth on, a sustained slow drag can also hold it open after you lift. Idle compaction tucks it away after a pause.</p>}
        <label className="switch-label"><span>Pinch to stretch Crown</span><input type="checkbox" checked={settings.pinchHeight} onChange={event => update('pinchHeight', event.target.checked)} /></label>
        <p className="tuning-note">Spread two fingers vertically on the non-compact Crown for finer scrolling. Pinch inward to return to normal.</p>
        {motion.map(field => slider(field, field.key === 'precisionHeight' && !settings.pinchHeight))}
        <label className="switch-label"><span>Contextual precision</span><input type="checkbox" checked={settings.contextPrecision} onChange={event => update('contextPrecision', event.target.checked)} /></label>
        {!showCompactGestures && <p className="tuning-note">Drag slowly for precise scrolling. Moving faster increases the distance traveled through the portfolio.</p>}
      </>}
      {name === 'Clutch' && <>
        <label className="select-label"><span>Clutch mode</span><select value={settings.clutch} onChange={event => update('clutch', event.target.value as CrownSettings['clutch'])}>
          <option value="momentary">Momentary</option><option value="sustained">Sustained</option>
        </select></label>
        {clutch.map(field => slider(field))}
        <p className="tuning-note">{settings.clutch === 'momentary' ? 'Hold in the labeled position to peek at nearby dials. Interact with a neighboring dial during the release window to keep Browse open.' : 'Hold in the labeled position to open nearby dials. Browse stays open when you lift.'}</p>
      </>}
    </div>)}
    <div className="tuning-actions">
      <button className="button button-primary" onClick={save}><Save size={14} /> Save settings</button>
      <button className="button button-quiet" onClick={download}><Download size={15} /> Export</button>
    </div>
    {message && <p className="tuning-status" role="status">{message}</p>}
    {!dismiss && <a className="mobile-tuning" href="#crown-simulator">Back to simulator</a>}
  </aside>
}

export default function CrownLab({ initialHistoryTab, initialFullScreen, initialGuide }: {
  initialHistoryTab: HistoryTab | null
  initialFullScreen: boolean
  initialGuide: boolean
}) {
  const [settings, setSettings] = useState(defaultSettings)
  const [preview, setPreview] = useState<{ mode: CrownPreviewMode } | null>(null)
  const [adjusted, setAdjusted] = useState<string | null>(null)
  const adjustmentTimer = useRef(0)
  const manualOverride = useRef<{ field: string; until: number } | null>(null)
  const [theme, setTheme] = useState<Theme>('dark')
  const themeOverride = useRef<Theme | null>(null)
  const [reduced, setReduced] = useState(false)
  const [stageSize, setStageSize] = useState({ width: 780, height: 333, dockOffset: 0 })
  const [active, setActive] = useState<string>(initialGuide ? guideFields[0].key : initialHistoryTab ?? 'overview')
  const [progress, setProgress] = useState(0)
  const [scrollOffset, setScrollOffset] = useState(0)
  const [fullScreen, setFullScreen] = useState(initialFullScreen)
  const [tuningOpen, setTuningOpen] = useState(false)
  const [guide, setGuide] = useState(initialGuide)
  const guideActive = useRef(initialGuide)
  const [historyTab, setHistoryTab] = useState(initialHistoryTab)
  const historyActive = useRef(initialHistoryTab)
  const historyGroup = historyTab ? historyGroups[historyTab] : null
  const dialItems = guide ? guideCheckpoints : historyGroup?.checkpoints ?? checkpoints
  const guideCategory = guideGroups.find(group => group.fields.some(field => field.key === active))
  const selectedDial = guide ? guideCategory?.fields[0].key ?? guideCheckpoints[0].id : active
  const currentView = crownViews[guide ? 2 : historyTab ? 1 : 0]
  const stage = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const focusAfterViewChange = useRef(false)
  const sections = useRef(new Map<string, HTMLElement>())
  const remainder = useRef(0)
  const touchScrollFrame = useRef(0)
  const navigation = useRef<HTMLDialogElement>(null)
  const navButton = useRef<HTMLButtonElement>(null)
  const tuningButton = useRef<HTMLButtonElement>(null)
  const tuningPress = useRef<{ button: HTMLButtonElement; pointer: number; x: number; y: number } | null>(null)
  const tuningTap = useRef<{ button: HTMLButtonElement; time: number; timer: number; fired: boolean } | null>(null)
  const [nativeScroll, setNativeScroll] = useState(false)

  const previewPolicy = settings.guidePreview

  useEffect(() => () => clearTimeout(adjustmentTimer.current), [])
  useEffect(() => {
    if (!guide || tuningOpen || previewPolicy !== 'pause') return
    const field = guideFields.find(item => item.key === active)
    if (!field) return
    const timer = window.setTimeout(() => {
      const override = manualOverride.current
      if (override && (override.field === field.key || performance.now() < override.until)) return
      setPreview({ mode: settingPreviewModes[field.key] })
    }, 560)
    return () => clearTimeout(timer)
  }, [active, guide, previewPolicy, scrollOffset, tuningOpen])

  useEffect(() => {
    manualOverride.current = null
    setPreview(null)
  }, [guide])

  function useCrownManually() {
    if (!guide) return
    manualOverride.current = { field: active, until: performance.now() + 740 }
    setPreview(null)
  }

  function updateGuide(field: GuideField, next: CrownSettings) {
    setSettings(next)
    setAdjusted(field.key)
    clearTimeout(adjustmentTimer.current)
    adjustmentTimer.current = window.setTimeout(() => setAdjusted(null), 580)
    if (previewPolicy !== 'adjust' || manualOverride.current?.field === field.key) return
    setPreview({ mode: settingPreviewModes[field.key] })
  }

  useEffect(() => () => clearTimeout(tuningTap.current?.timer), [])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(themeKey)
      if (saved === 'light' || saved === 'dark') themeOverride.current = saved
    } catch {
      // The switch still works for this visit without saved storage.
    }
    const preference = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () => setTheme(themeOverride.current ?? (preference.matches ? 'light' : 'dark'))
    apply()
    preference.addEventListener('change', apply)
    return () => preference.removeEventListener('change', apply)
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    themeOverride.current = next
    setTheme(next)
    try { localStorage.setItem(themeKey, next) } catch { /* keep the session choice */ }
  }


  useEffect(() => {
    const sync = () => {
      const params = new URLSearchParams(window.location.search)
      const requestedHistory = resolveHistoryTab(params.get('history'), params.get('tab'))
      const requestedGuide = resolveGuide(params.get('guide'), requestedHistory)
      const full = requestedGuide || params.get('test') === 'fullscreen'
      setFullScreen(full)
      guideActive.current = requestedGuide
      setGuide(guideActive.current)
      if (!full) setTuningOpen(false)
      historyActive.current = requestedHistory
      setHistoryTab(requestedHistory)
    }
    sync()
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  useEffect(() => {
    jumpTo(0)
    if (focusAfterViewChange.current) {
      focusAfterViewChange.current = false
      stage.current?.parentElement?.querySelector<HTMLButtonElement>('.dial-hit')?.focus({ preventScroll: true })
    }
  }, [guide, historyTab])

  function selectHistoryTab(next: HistoryTab | null) {
    const url = new URL(window.location.href)
    if (next) url.searchParams.set('history', '1')
    else {
      url.searchParams.delete('history')
      url.searchParams.set('guide', '0')
    }
    if (next === 'airpods-listening') url.searchParams.set('tab', next)
    else url.searchParams.delete('tab')
    window.history.replaceState(null, '', url)
    historyActive.current = next
    setHistoryTab(next)
  }

  function toggleFullScreen(next: boolean) {
    const url = new URL(window.location.href)
    if (next) url.searchParams.set('test', 'fullscreen')
    else {
      url.searchParams.delete('test')
      url.searchParams.set('guide', '0')
      guideActive.current = false
      setGuide(false)
      setTuningOpen(false)
    }
    window.history.replaceState(null, '', url)
    setFullScreen(next)
  }

  function toggleGuide() {
    const next = !guide
    const url = new URL(window.location.href)
    url.searchParams.set('test', 'fullscreen')
    if (next) {
      url.searchParams.set('guide', '1')
      setFullScreen(true)
    } else url.searchParams.set('guide', '0')
    window.history.replaceState(null, '', url)
    guideActive.current = next
    setGuide(next)
    setTuningOpen(false)
  }

  function selectBrowseView(id: string) {
    if (id === 'guide') {
      focusAfterViewChange.current = true
      toggleGuide()
      return
    }
    if (id !== 'portfolio' && id !== 'history') return
    const url = new URL(window.location.href)
    const nextHistory = id === 'history' ? historyTab ?? 'iphone-product' : null
    if (nextHistory) {
      url.searchParams.delete('guide')
      url.searchParams.set('history', '1')
    } else {
      url.searchParams.set('guide', '0')
      url.searchParams.delete('history')
      url.searchParams.delete('tab')
    }
    window.history.replaceState(null, '', url)
    focusAfterViewChange.current = true
    guideActive.current = false
    historyActive.current = nextHistory
    setGuide(false)
    setHistoryTab(nextHistory)
    setTuningOpen(false)
  }

  function closeTuning() {
    setTuningOpen(false)
    tuningButton.current?.focus({ preventScroll: true })
  }

  function startTuningPress(event: ReactPointerEvent<HTMLDivElement>) {
    if (!fullScreen || !event.isPrimary || !(event.target instanceof Element)) return
    const button = event.target.closest<HTMLButtonElement>('.tuning button, .experiment-heading button, .history-toggle, .dial-zoom button, .dial-section-controls button, .guide-preview-button, .detail-gesture-options button')
    if (!button) return
    clearTimeout(tuningTap.current?.timer)
    tuningTap.current = null
    if (event.pointerType === 'touch') tuningPress.current = { button, pointer: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function finishTuningPress(event: ReactPointerEvent<HTMLDivElement>) {
    const press = tuningPress.current
    if (!press || press.pointer !== event.pointerId) return
    tuningPress.current = null
    // A captured Crown drag can suppress the next native touch click.
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9 ||
        !press.button.contains(document.elementFromPoint(event.clientX, event.clientY))) return
    const tap = { button: press.button, time: event.timeStamp, timer: 0, fired: false }
    tuningTap.current = tap
    tap.timer = window.setTimeout(() => {
      tap.fired = true
      tap.button.click()
    }, 60)
  }

  useEffect(() => {
    setSettings(readSettings())
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(media.matches)
    sync()
    if (media.addEventListener) media.addEventListener('change', sync)
    else media.addListener(sync)
    const stageElement = stage.current
    const measure = () => {
      if (!stageElement) return
      const { width, height, right } = stageElement.getBoundingClientRect()
      setStageSize({ width, height, dockOffset: Math.max(0, document.documentElement.clientWidth - right) })
      scrollState()
    }
    const resize = new ResizeObserver(measure)
    if (stageElement) resize.observe(stageElement)
    measure()
    window.addEventListener('resize', measure)
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', sync)
      else media.removeListener(sync)
      resize.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  function scrollState() {
    const pane = viewport.current
    if (!pane) return
    const max = pane.scrollHeight - pane.clientHeight
    setProgress(max <= 0 ? 0 : Math.max(0, Math.min(1, pane.scrollTop / max)))
    setScrollOffset(pane.scrollTop)
    const ids = guideActive.current ? guideFields.map(field => field.key)
      : (historyActive.current ? historyGroups[historyActive.current].checkpoints : checkpoints).map(item => item.id)
    let latest = ids[0]
    for (const id of ids) {
      const section = sections.current.get(id)
      if (section && section.offsetTop <= pane.scrollTop + 36) latest = id
    }
    setActive(latest)
    setNativeScroll(pane.scrollTop > 0)
  }

  function stopTouchScrollTracking() {
    cancelAnimationFrame(touchScrollFrame.current)
    touchScrollFrame.current = 0
  }

  useEffect(() => stopTouchScrollTracking, [])

  function trackTouchScroll() {
    if (touchScrollFrame.current) return
    let last = viewport.current?.scrollTop
    function measure() {
      const next = viewport.current?.scrollTop
      if (next !== last) {
        last = next
        scrollState()
      }
      touchScrollFrame.current = requestAnimationFrame(measure)
    }
    touchScrollFrame.current = requestAnimationFrame(measure)
  }

  function scrollBy(pixels: number) {
    const pane = viewport.current
    if (!pane) return 0
    const start = pane.scrollTop
    const requested = start + pixels + remainder.current
    const end = Math.max(0, Math.min(requested, pane.scrollHeight - pane.clientHeight))
    pane.scrollTop = end
    remainder.current = end === requested ? end - pane.scrollTop : 0
    scrollState()
    return requested - end
  }

  function jumpTo(pixels: number) {
    const pane = viewport.current
    if (!pane) return
    pane.scrollTop = pixels
    remainder.current = 0
    scrollState()
  }

  function scrollToProgress(next: number) {
    const pane = viewport.current
    if (pane) jumpTo(next * (pane.scrollHeight - pane.clientHeight))
  }

  function select(id: string) {
    const section = sections.current.get(id)
    if (section) jumpTo(section.offsetTop)
  }

  function getItemProgress(id: string) {
    const pane = viewport.current
    const section = sections.current.get(id)
    if (!pane || !section) return progress
    const max = pane.scrollHeight - pane.clientHeight
    return max > 0 ? Math.max(0, Math.min(1, section.offsetTop / max)) : 0
  }

  function sectionRef(id: string) {
    return (element: HTMLElement | null) => {
      if (element) sections.current.set(id, element)
      else sections.current.delete(id)
    }
  }

  const themeLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
  const themeButton = <button type="button" className="button theme-toggle" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
    {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
  </button>

  return <div className="crown-lab" data-fullscreen={fullScreen} data-guide={guide} data-theme={theme}
    onPointerDown={startTuningPress} onPointerUp={finishTuningPress}
    onPointerMove={event => {
      const press = tuningPress.current
      if (press?.pointer === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9) tuningPress.current = null
    }}
    onPointerCancel={event => { if (tuningPress.current?.pointer === event.pointerId) tuningPress.current = null }}
    onClickCapture={event => {
      const tap = tuningTap.current
      if (!tap || event.detail === 0 || !(event.target instanceof Element) ||
          !tap.button.contains(event.target) || event.timeStamp - tap.time > 650) return
      clearTimeout(tap.timer)
      tuningTap.current = null
      if (tap.fired) {
        event.preventDefault()
        event.stopPropagation()
      }
    }}>
    <a href="#crown-lab-main" className="skip">Skip to experiment</a>
    <header className="topbar"><div className="frame topbar-inner">
      <div className="brand"><Link href="/" aria-label="Studio Kranz portfolio"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span> STUDIO KRANZ</Link><span className="brand-divider" /><span className="brand-lab">Interaction Lab</span></div>
      <div className="topbar-actions">
        {themeButton}
        <button className="button nav-button" aria-label="Conventional nav" ref={navButton} onClick={() => navigation.current?.showModal()}><List size={16} /> <span>Conventional nav</span></button>
      </div>
    </div></header>
    <main className="frame" id="crown-lab-main">
      <div className="introduction">
        <div className="intro-meta"><span><i /> INTERACTION PROTOTYPE</span><span className="review-pill">LIVE PROTOTYPE</span></div>
        <h1>Universal Adaptive Crown</h1>
        <p>A tactile navigation experiment for the Studio Kranz portfolio.</p>
        <a className="mobile-tuning" href="#live-tuning"><SlidersHorizontal size={14} /> Live tuning</a>
      </div>
      <div className="workbench">
        <div className="experiment-column">
          <section className="experiment panel" id="crown-simulator" aria-labelledby="experiment-title"
            onKeyDown={event => {
              if (!fullScreen || event.key !== 'Escape' || event.defaultPrevented) return
              if (tuningOpen) closeTuning()
              else toggleFullScreen(false)
            }}>
            <header className="experiment-heading">
              <div><Focus size={17} /><h2 id="experiment-title">Crown simulator</h2></div>
              <button className="button screen-test" aria-pressed={fullScreen}
                aria-label={fullScreen ? 'Exit full-screen test' : undefined} onClick={() => toggleFullScreen(!fullScreen)}>
                {fullScreen ? <Minimize size={14} /> : <Maximize size={14} />}
                {fullScreen ? 'Exit' : 'Full-screen test'}
              </button>
              {fullScreen && <button className="button screen-test tuning-toggle" ref={tuningButton}
                aria-label="Live tuning" aria-controls="live-tuning" aria-expanded={tuningOpen}
                onClick={() => tuningOpen ? closeTuning() : setTuningOpen(true)}>
                <SlidersHorizontal size={14} />
                <span className="tuning-toggle-label">Live tuning</span>
                <span className="tuning-toggle-short">Tuning</span>
              </button>}
              <button type="button" className="button screen-test guide-toggle" aria-label="Tuning Guide"
                aria-pressed={guide} onClick={toggleGuide}>
                <BookOpen size={14} aria-hidden="true" /> Guide
              </button>
              {fullScreen && themeButton}
            </header>
            <div className="stage-surface">
              <div className="stage" ref={stage}>
                <div className="stage-grid" aria-hidden="true" />
                <div className="orbits" aria-hidden="true"><i /><i /><i /><b /><b /></div>
                <div className="stage-label" data-history={!guide && Boolean(historyGroup)}>{currentView.label}</div>
                <div className="portfolio-scroll" aria-label={guide ? 'Crown tuning guide' : historyGroup ? historyTitle : 'Scrollable portfolio content'} role="region" tabIndex={0} ref={viewport} onScroll={scrollState}
                  onTouchStart={trackTouchScroll} onTouchEnd={stopTouchScrollTracking} onTouchCancel={stopTouchScrollTracking}>
                  {guide ? guideFields.map((field, index) => {
                    const heading = `guide-${field.key}-title`
                    const description = `guide-${field.key}-description`
                    return <section className="portfolio-section guide-step" key={field.key} ref={sectionRef(field.key)} aria-labelledby={heading}>
                      <div className="guide-card" data-adjusted={adjusted === field.key}>
                        <div className="guide-category">{field.category}</div>
                        <h3 id={heading}>{field.label}</h3>
                        <p id={description}>{tuningExplanations[field.key]}</p>
                        <div className="guide-control">
                          <GuideControl field={field} settings={settings} change={next => updateGuide(field, next)} description={description} />
                        </div>
                        <button type="button" className="guide-preview-button" onClick={() => {
                          manualOverride.current = null
                          setPreview({ mode: settingPreviewModes[field.key] })
                        }}>Preview in {previewModeLabels[settingPreviewModes[field.key]]}</button>
                        {index === 0 && <p className="guide-instructions">Use the Crown to choose a category or setting. You can take over the Crown at any time.</p>}
                      </div>
                    </section>
                  }) : historyGroup ? historyGroup.visits.map(visit => <section className="portfolio-section history-section" key={visit.id} ref={sectionRef(visit.id)}>
                    <span className="portfolio-kicker">{visit.id === historyTab ? 'CURRENT SAMPLE TAB' : `${visit.daysAgo} DAYS AGO · ${historyGroup.topic.toUpperCase()}`}</span>
                    <h3>{visit.label}<span>.</span></h3>
                    <p>{visit.summary}</p>
                    {visit.details.length > 0 && <p className="history-keywords">{visit.details.join(' · ')}</p>}
                  </section>) : <>
                  <section className="portfolio-section overview" ref={sectionRef('overview')}>
                    <span className="portfolio-kicker">STUDIO KRANZ / WORK</span>
                    <h3>Selected<br />work<span>.</span></h3>
                    <p>Experiments in art direction, digital experience and industrial design.</p>
                    <button className="text-button" onClick={() => select('monolith')}><ArrowDown size={15} /> Explore projects</button>
                  </section>
                  {projects.map((project, index) => <section className="portfolio-section project-section" key={project.id} ref={sectionRef(project.id)}>
                    <img src={project.image} alt="" />
                    <div><span className="portfolio-kicker">PROJECT 0{index + 1}</span><h3>{project.title}<span>.</span></h3><p>{project.summary}</p></div>
                  </section>)}
                  <section className="portfolio-section" ref={sectionRef('process')}>
                    <span className="portfolio-kicker">TOPIC / PROCESS</span><h3>Studio<br />process<span>.</span></h3><p>Start with material, motion, and the feel of a single interaction. Refine the system by working through its smallest details.</p>
                  </section>
                  <section className="portfolio-section" ref={sectionRef('notes')}>
                    <span className="portfolio-kicker">NOTE / DESIGN REVIEW</span><h3>Review<br />notes<span>.</span></h3><p>Slide the Crown along the edge to move through the page. Drag beside it or hold it for finer scrolling. Pull left to reveal ticks and browse dials.</p>
                  </section>
                  </>}
                </div>
                <div className="stage-meter" aria-hidden="true"><span>{String(Math.round(progress * 100)).padStart(2, '0')}%</span><i><b style={{ width: `${progress * 100}%` }} /></i></div>
              </div>
              <AdaptiveCrown key={guide ? 'guide' : historyTab ?? 'portfolio'} compactControls showModeLabel preview={guide ? preview : null}
                onManualControl={guide ? useCrownManually : undefined}
                browseViews={{ items: crownViews, currentId: currentView.id, onSelect: selectBrowseView }}
                sectionDetail={guide ? { marks: guideDetailMarks, items: guideSubsections, selectedId: active } : undefined}
                items={dialItems} selectedId={selectedDial} settings={settings} width={stageSize.width} height={stageSize.height}
                dockOffset={stageSize.dockOffset} progress={progress} scrollOffset={scrollOffset}
                context={active === 'notes' || active === 'process' ? 'discussion' : nativeScroll ? 'reading' : 'idle'}
                reducedMotion={reduced} fullScreen={fullScreen} onSelect={select} getItemProgress={getItemProgress} onScrollBy={scrollBy} onScrollTo={scrollToProgress}
                onHeightChange={precisionHeight => setSettings(value => ({ ...value, precisionHeight }))}
                onZoom={dialZoom => setSettings(value => ({ ...value, dialZoom }))} />
              {guide && <GuidePreviewChoice className="history-tab guide-preview-choice"
                value={previewPolicy} change={guidePreview => {
                  setPreview(null)
                  manualOverride.current = null
                  setSettings(value => ({ ...value, guidePreview }))
                }} />}
              {!guide && historyTab && <label className="history-tab">
                <span className="sr-only">Current sample tab</span>
                <select value={historyTab} onChange={event => selectHistoryTab(event.target.value as HistoryTab)}>
                  {historyTabs.map(tab => <option key={tab} value={tab}>{historyGroups[tab].label}</option>)}
                </select>
              </label>}
              {!guide && <button type="button" className="button history-toggle" aria-pressed={Boolean(historyTab)} onClick={() => selectHistoryTab(historyTab ? null : 'iphone-product')}>
                {historyTab ? crownViews[0].label : crownViews[1].label}
              </button>}
            </div>
            <footer className="gesture-guide" aria-label="Gesture guide">
              <span><ArrowLeftRight size={15} /> <b>Drag left</b> for the Labeled Dial</span>
              <span><ArrowDownUp size={15} /> <b>Slide the Crown</b> to navigate</span>
              <span><Layers2 size={15} /> <b>Pull farther</b> for the View Switcher</span>
            </footer>
          </section>
          <section className="samples" aria-labelledby="samples-title" hidden={Boolean(historyTab)}>
            <div className="samples-heading"><h2 id="samples-title">Portfolio checkpoints</h2><span>SYNTHETIC CONTENT</span></div>
            <div className="project-grid">
              {projects.map((project, index) => <button key={project.id} className="crown-lab-project-card panel" onClick={() => { select(project.id); stage.current?.scrollIntoView({ block: 'nearest' }) }}>
                <div className="project-image"><img src={project.image} alt="" /><span>0{index + 1}</span><ArrowUpRight size={17} /></div>
                <div className="project-caption"><strong>{project.title}</strong><span>{project.type}</span></div>
              </button>)}
            </div>
          </section>
        </div>
        <Tuning settings={settings} change={setSettings} hidden={fullScreen && !tuningOpen} showCompactGestures showGuidePreview
          dismiss={fullScreen ? closeTuning : undefined} />
      </div>
      <footer className="page-footer"><span>Studio Kranz Interaction Lab</span><span><Circle size={8} /> Standalone prototype · 07 Dec 2026 proposal</span></footer>
    </main>
    <dialog ref={navigation} className="navigation-dialog" aria-labelledby="navigation-title" onClose={() => navButton.current?.focus()}
      onClick={event => { if (event.target === event.currentTarget) navigation.current?.close() }}>
      <div className="navigation-inner">
        <div className="navigation-heading"><h2 id="navigation-title">Portfolio navigation</h2><button aria-label="Close navigation" className="icon-button" onClick={() => navigation.current?.close()}><X size={18} /></button></div>
        <nav aria-label="Conventional portfolio navigation">
          {dialItems.map(item => <button key={item.id} aria-current={item.id === active ? 'location' : undefined} onClick={() => { select(item.id); navigation.current?.close(); stage.current?.scrollIntoView({ block: 'nearest' }) }}>
            <span>{item.label}</span><small>{item.kind}</small><ArrowUpRight size={15} />
          </button>)}
        </nav>
      </div>
    </dialog>
  </div>
}
