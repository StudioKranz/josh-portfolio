import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Minus, Plus } from 'lucide-react'
import type { CrownContext, CrownItem, CrownPreviewMode, CrownSettings } from './crownConfig'
import { detailGestureHints, maxDialZoom, maxPrecisionHeight, previewModeLabels } from './crownConfig'
import { DetailDial } from './DetailDial'
import './crown.css'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const blend = (from: number, to: number, fraction: number) => from + (to - from) * fraction
const fluteCount = 56
const rimFlutes = Array.from({ length: fluteCount }, (_, index) => {
  const angle = index / fluteCount * 360
  return {
    angle,
    light: 0.21 + (Math.sin((angle - 35) * Math.PI / 180) + 1) * 0.17,
  }
})

type Position = 0 | 0.5 | 1
const edgeSnapLimit = 0.13
const edgeGrowthStart = 0.025
const mediumCompactness = 0.48
const positionFor = (value: number): Position => value < edgeSnapLimit ? 0 : value < 0.87 ? 0.5 : 1
const positionName = { 0: 'Edge', 0.5: 'Labeled', 1: 'Browse' }
const edgeResistance = 50
const middleResistance = 1.85
const middleDetent = 0.055
const dialTapSlop = 11

function elasticReveal(raw: number, reducedMotion: boolean) {
  // The same flat spot holds the labeled dial from either direction.
  const offset = raw - 0.5
  raw = 0.5 + Math.sign(offset) * Math.max(0, Math.abs(offset) - middleDetent) / (1 - 2 * middleDetent)
  if (reducedMotion) return raw
  const stops = [0, 0.5, 1]
  const next = stops.findIndex(stop => raw <= stop)
  if (next === 0) return 0
  if (next < 0) return 1
  const start = stops[next - 1]
  const end = stops[next]
  const fraction = (raw - start) / (end - start)
  const eased = fraction <= 0.5
    ? 0.5 * Math.pow(2 * fraction, middleResistance)
    : 1 - 0.5 * Math.pow(2 * (1 - fraction), middleResistance)
  return blend(start, end, eased)
}
const sizeTransition = 480
const edgeSizeTransition = 820
const manualEdgeTransition = 420
const edgeRestDelay = 4000
const edgeCompactDelay = 12000
const edgeReleaseTransition = 240
const fineDragSpeed = 0.16
const coarseDragSpeed = 0.95
const dragResponseTime = 95
const speedFilterTime = 55
const precisionEntryTravel = 24
const precisionEntryTime = 110
const precisionGrowthTime = 165
const compactDragMotion = {
  speedFilter: 120,
  growth: 200,
  contraction: 250,
  deadband: 0.025,
  maxUpdate: 24,
  latchThreshold: 0.6,
}
const edgeDropZone = 28
const dockCommitDistance = 52
const edgeIdleDelay = 1200
const detailIdleDelay = 5500
const precisionGain = 0.65
const gridInset = 12
const gridTop = 54
const gridGap = 9
const tileLabelHeight = 28
const markTravel = 288

type Pinch = {
  x: number
  y: number
  height: number
  zoom: number
  canStretch: boolean
  canZoom: boolean
  opensDetail: boolean
  axis?: 'height' | 'zoom' | 'ignored'
}

type Geometry = { size: number; edge: number; alpha: number; angle: number; thickness: number; reach: number }
type Gesture = {
  pointer: number
  capture: HTMLButtonElement
  y: number
  startX: number
  startY: number
  startPosition: Position
  startReveal: number
  startCandidate: number
  sectionTurn?: { from: number; index: number }
  detailStart?: number
  axis: 'pending' | 'reveal' | 'scroll' | 'scrub' | 'browse' | 'ignored'
  sourceIndex?: number
  trackInset: number
  speed?: number
  startedCompact: boolean
  grabbedWheel: boolean
  holdActivated?: boolean
  precise: boolean
  edgeMotion?: { precision: number; travel: number; slowTime: number }
  scrub?: { progress: number; travel: number; overflow: number }
  time: number
}

type Props = {
  browseViews?: {
    items: readonly CrownItem[]
    currentId: string
    onSelect: (id: string) => void
  }
  sectionDetail?: {
    items: readonly CrownItem[]
    marks: readonly CrownItem[]
    selectedId: string
  }
  compactControls?: boolean
  showModeLabel?: boolean
  preview?: { mode: CrownPreviewMode } | null
  onManualControl?: () => void
  scrubLane?: boolean
  threadMarks?: readonly CrownItem[]
  items: readonly CrownItem[]
  selectedId: string
  settings: CrownSettings
  width: number
  height: number
  dockOffset?: number
  progress: number
  scrollOffset?: number
  context?: CrownContext
  reducedMotion?: boolean
  fullScreen?: boolean
  onSelect: (id: string) => void
  getItemProgress: (id: string) => number
  onScrollBy: (pixels: number) => number
  onScrollTo: (progress: number) => void
  onZoom: (zoom: number) => void
  onHeightChange: (height: number) => void
}

export function AdaptiveCrown({
  items, threadMarks, browseViews, sectionDetail, compactControls = false, showModeLabel = false, preview, onManualControl, scrubLane = false, selectedId, settings, width, height, dockOffset = 0, progress, scrollOffset, context = 'idle',
  reducedMotion = false, fullScreen = false, onSelect, getItemProgress, onScrollBy, onScrollTo, onZoom, onHeightChange,
}: Props) {
  const selectedIndex = Math.max(0, items.findIndex(item => item.id === selectedId))
  const bankItems = browseViews?.items ?? items
  const currentBankId = browseViews?.currentId ?? selectedId
  const bankIndex = Math.max(0, bankItems.findIndex(item => item.id === currentBankId))
  const [reveal, setReveal] = useState(0)
  const [position, setPosition] = useState<Position>(0)
  const [candidate, setCandidate] = useState<number | null>(null)
  const [liftedIndex, setLiftedIndex] = useState<number | null>(null)
  const [dockProgress, setDockProgress] = useState<number | null>(null)
  const [phase, setPhase] = useState<'rest' | 'engaged' | 'scrolling' | 'revealing'>('rest')
  const [frozen, setFrozen] = useState<Geometry | null>(null)
  const [settling, setSettling] = useState(false)
  const [sizing, setSizing] = useState(0)
  const [expandedDetail, setExpandedDetail] = useState(false)
  const [detailCursor, setDetailCursor] = useState<{ id: string; progress: number } | null>(null)
  const [edgeIdle, setEdgeIdle] = useState(false)
  const [edgeSize, setEdgeSize] = useState<'full' | 'medium' | 'compact'>(compactControls ? 'compact' : 'full')
  const [edgeSwipe, setEdgeSwipe] = useState(0)
  const [edgePrecision, setEdgePrecision] = useState<number | null>(null)
  const [edgeActivity, setEdgeActivity] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [rubberTravel, setRubberTravel] = useState(0)
  const [rubberIsScrubbing, setRubberIsScrubbing] = useState(false)
  const [rubberReturning, setRubberReturning] = useState(false)
  const blockedTravel = useRef(0)
  const gesture = useRef<Gesture | null>(null)
  const appliedPreview = useRef<Props['preview']>(null)
  const wheelTurn = useRef({ distance: 0, time: 0 })
  const touchPoints = useRef(new Map<number, { x: number; y: number }>())
  const pinchOrigin = useRef<Pinch | null>(null)
  const timers = useRef({ hold: 0, release: 0, settle: 0, size: 0, rubber: 0, rubberRest: 0 })
  const input = useRef<HTMLButtonElement>(null)
  const detailControls = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const fraction = useRef(0)
  const heldReturn = useRef<Position | null>(null)
  const bankPress = useRef<{ button: HTMLButtonElement; pointer: number; x: number; y: number } | null>(null)
  const bankActivation = useRef<{ button: HTMLButtonElement; time: number } | null>(null)
  const draggedButton = useRef<HTMLButtonElement | null>(null)
  const help = useId()
  const scrollReadout = useId()
  const explorer = useId()

  useEffect(() => {
    const pending = timers.current
    return () => Object.values(pending).forEach(clearTimeout)
  }, [])

  const wakeEdge = useCallback(() => {
    setEdgeIdle(false)
    setEdgeActivity(activity => activity + 1)
  }, [])

  const animateSize = useCallback((duration = sizeTransition) => {
    if (reducedMotion) return
    clearTimeout(timers.current.size)
    setSizing(duration)
    timers.current.size = window.setTimeout(() => setSizing(0), duration)
  }, [reducedMotion])

  const scrollActivity = scrollOffset ?? progress

  useEffect(() => setExpandedDetail(false), [fullScreen])

  useEffect(() => {
    if (!expandedDetail || position !== 0.5) return
    const collapse = () => {
      if (detailControls.current?.contains(document.activeElement)) input.current?.focus({ preventScroll: true })
      animateSize()
      setExpandedDetail(false)
    }
    const leavePage = () => { if (document.hidden) collapse() }
    document.addEventListener('visibilitychange', leavePage)
    const timeout = phase === 'rest' ? window.setTimeout(collapse, detailIdleDelay) : undefined
    return () => {
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', leavePage)
    }
  }, [animateSize, edgeActivity, expandedDetail, phase, position, scrollActivity, settings])

  useEffect(() => {
    if (position !== 0 || phase !== 'rest') {
      setEdgeIdle(false)
      return
    }
    // Keep the Crown visibly present while it settles. Each idle stage has its own delay.
    const fade = window.setTimeout(() => setEdgeIdle(true), edgeSize === 'compact' ? edgeIdleDelay : edgeRestDelay)
    const resize = settings.compactIdle && edgeSize !== 'compact' ? window.setTimeout(() => {
      if (gesture.current || pinchOrigin.current) return
      animateSize(edgeSizeTransition)
      setEdgeSize(edgeSize === 'full' ? 'medium' : 'compact')
    }, edgeSize === 'full' ? edgeRestDelay : edgeCompactDelay) : undefined
    return () => {
      clearTimeout(fade)
      clearTimeout(resize)
    }
  }, [animateSize, edgeActivity, edgeSize, phase, position, scrollActivity, settings.compactIdle])

  useEffect(() => setEdgeIdle(false), [scrollActivity])

  const releaseRubber = useCallback(() => {
    clearTimeout(timers.current.rubber)
    if (blockedTravel.current === 0) return
    blockedTravel.current = 0
    setRubberTravel(0)
    setRubberReturning(!reducedMotion)
    clearTimeout(timers.current.rubberRest)
    timers.current.rubberRest = window.setTimeout(() => setRubberReturning(false), 340)
  }, [reducedMotion])

  const stretchRubber = useCallback((overflow: number, held: boolean, scrubbing = false) => {
    if (Math.abs(overflow) < 0.01) {
      releaseRubber()
      return
    }
    const previous = !scrubbing && Math.sign(blockedTravel.current) === Math.sign(overflow) ? blockedTravel.current : 0
    blockedTravel.current = clamp(previous + overflow, -240, 240)
    setRubberReturning(false)
    setRubberIsScrubbing(scrubbing)
    setRubberTravel(blockedTravel.current)
    clearTimeout(timers.current.rubberRest)
    clearTimeout(timers.current.rubber)
    if (!held) timers.current.rubber = window.setTimeout(releaseRubber, 100)
  }, [releaseRubber])

  const scrollCrown = useCallback((pixels: number, held = false) => {
    if (pixels !== 0) stretchRubber(onScrollBy(pixels), held)
  }, [onScrollBy, stretchRubber])

  const adaptive = settings.adaptive
  const size = Math.min(
    settings.height * (adaptive ? (context === 'reading' ? 0.9 : context === 'discussion' ? 0.96 : 1) + Math.min(0.15, Math.max(0, (items.length - 3) * 0.025)) : 1),
    Math.max(112, Math.min(width - 28, height - 30)),
  )
  const geometry = frozen ?? {
    size,
    edge: settings.protrusion * (adaptive ? context === 'reading' ? 0.73 : context === 'discussion' ? 0.88 : 1 : 1),
    alpha: (1 - settings.transparency / 100) * (adaptive ? context === 'discussion' ? 0.88 : context === 'reading' ? 0.73 : 1 : 1),
    angle: settings.angle,
    thickness: settings.thickness,
    reach: settings.reach,
  }
  const middleAngle = 36
  const towardMiddle = clamp(reveal * 2, 0, 1)
  const towardFull = clamp(reveal * 2 - 1, 0, 1)
  const compact = position === 0 && edgeSize === 'compact'
  const edgePullReady = compact && phase === 'revealing' && reveal >= edgeGrowthStart && reveal < edgeSnapLimit
  const edgeCompactness = edgeSize === 'compact' ? 1 : edgeSize === 'medium' ? mediumCompactness : 0
  const compactPull = reveal < edgeSnapLimit
    ? blend(1, mediumCompactness, clamp(reveal / edgeSnapLimit, 0, 1))
    : mediumCompactness * (1 - clamp((reveal - edgeSnapLimit) / (0.32 - edgeSnapLimit), 0, 1))
  const swipeCommit = Math.max(20, settings.threshold + 5)
  const restingCompactness = compactControls && position === 0
    ? (edgeSwipe >= 0 ? blend(edgeCompactness, 0, edgeSwipe) : blend(edgeCompactness, 1, -edgeSwipe)) *
      (1 - clamp(towardMiddle * 1.6, 0, 1))
    : compact ? compactPull : position === 0 ? edgeCompactness * (1 - clamp(towardMiddle * 1.6, 0, 1)) : 0
  const compactFraction = edgePrecision === null ? restingCompactness : 1 - edgePrecision
  const heightScale = settings.pinchHeight
    ? compactControls && edgePrecision === null ? blend(settings.precisionHeight, 1, restingCompactness)
      : edgePrecision === null ? (compact ? 1 : settings.precisionHeight) : blend(1, settings.precisionHeight, edgePrecision)
    : 1
  const crownStretch = blend(heightScale, 1, towardFull)
  const precisionFactor = 1 / heightScale
  const closeBlend = expandedDetail ? Math.min(towardMiddle, 1 - towardFull) : 0
  const sectionNavigation = sectionDetail && position === 0.5
  const sectionItems = expandedDetail && sectionDetail ? sectionDetail.items : items
  const sectionIndex = Math.max(0, sectionItems.findIndex(item =>
    item.id === (expandedDetail && sectionDetail ? sectionDetail.selectedId : selectedId)))
  const sectionStep = clamp(48 / settings.sensitivity, 24, 96)
  const selectSection = useCallback((index: number) => {
    const item = sectionItems[clamp(index, 0, sectionItems.length - 1)]
    onManualControl?.()
    setDetailCursor(null)
    if (item) onSelect(item.id)
  }, [onManualControl, onSelect, sectionItems])
  const theta = blend(blend(geometry.angle, middleAngle, towardMiddle), 0, towardFull)
  const cosine = Math.cos(theta * Math.PI / 180)
  const columns = width < 520 ? 2 : 3
  const rows = Math.ceil(Math.max(bankItems.length, 1) / columns)
  const cellWidth = (width - gridInset * 2 - gridGap * (columns - 1)) / columns
  const cellHeight = (height - gridTop - gridInset - gridGap * (rows - 1)) / rows
  const fullSize = Math.max(24, Math.min(geometry.size, cellWidth - 20, cellHeight - tileLabelHeight - 12))
  const wheelIndex = liftedIndex ?? bankIndex
  const displayItem = browseViews && position !== 1
    ? items[selectedIndex]
    : bankItems[liftedIndex ?? candidate ?? bankIndex]
  const fullInset = width - (gridInset + (wheelIndex % columns) * (cellWidth + gridGap) + cellWidth / 2)
  const fullTop = gridTop + Math.floor(wheelIndex / columns) * (cellHeight + gridGap) + (cellHeight - tileLabelHeight) / 2
  const edgeDiameter = blend(geometry.size, Math.min(geometry.size, settings.compactHeight), compactFraction)
  const scrollProgress = clamp(progress, 0, 1)
  const baseTrackInset = Math.min(height / 2, edgeDiameter / 2 + 12)
  // Keep the scrollbar on the rail it was grabbed on while its diameter changes.
  const trackInset = gesture.current?.edgeMotion ? gesture.current.trackInset : Math.min(Math.max(baseTrackInset, height * 0.43), edgeDiameter * heightScale / 2 + 12)
  const trackTravel = Math.max(0, height - trackInset * 2)
  const edgeTop = trackInset + (dockProgress ?? scrollProgress) * trackTravel
  const detailTop = height / 2 + (reducedMotion ? 0 : closeBlend * (scrollProgress - 0.5) * Math.min(52, height * 0.085))
  const centerTop = blend(blend(edgeTop, detailTop, towardMiddle), fullTop, towardFull)
  const baseDiameter = blend(edgeDiameter, fullSize, towardFull)
  const diameter = baseDiameter
  const detailBaseDiameter = geometry.size * settings.middleScale
  const detailRadius = Math.max(1, detailBaseDiameter * settings.dialZoom * crownStretch / 2)
  const detailReach = Math.min(width * 0.76, detailBaseDiameter * Math.cos(middleAngle * Math.PI / 180) * settings.visibleFace / 100)
  const regularThickness = blend(geometry.thickness, Math.min(geometry.thickness, 11), compactFraction)
  const thickness = blend(regularThickness, geometry.thickness * 1.65, closeBlend)
  const visibleHalf = diameter / 2 * cosine
  const edgeProtrusion = blend(geometry.edge, Math.min(geometry.edge, 14), compactFraction)
  const protrusion = blend(edgeProtrusion, geometry.size * Math.cos(middleAngle * Math.PI / 180) + 12, towardMiddle)
  const baseInset = blend(protrusion - baseDiameter / 2 * cosine, fullInset, towardFull)
  const inset = baseInset
  const detachment = reducedMotion ? towardMiddle : clamp((towardMiddle - 0.10) / 0.90, 0, 1)
  const dockShift = dockOffset * (1 - detachment)
  const showBank = position === 1 && reveal > 0.85
  const fullHit = Math.max(44, fullSize + 10)
  const edgeSpin = scrollOffset === undefined ? scrollProgress * 1080 : scrollOffset * 0.82
  const fineSectionTurn = sectionNavigation && expandedDetail && settings.dialZoom >= 4
  const detailProgress = sectionNavigation
    ? (fineSectionTurn && detailCursor && detailCursor.id === sectionDetail?.selectedId
        ? detailCursor.progress : sectionItems[sectionIndex]?.progress ?? 0)
    : scrollProgress
  const rotateDetail = useCallback((requested: number) => {
    const progress = clamp(requested, 0, 1)
    const closest = sectionItems.reduce((best, item) =>
      Math.abs(item.progress - progress) < Math.abs(best.progress - progress) ? item : best)
    setDetailCursor({ id: closest.id, progress })
    if (closest.id !== sectionDetail?.selectedId) onSelect(closest.id)
  }, [onSelect, sectionDetail?.selectedId, sectionItems])
  const edgeFaded = position === 0 && phase === 'rest' && edgeIdle && !hovering
  const isIdle = position === 0 ? edgeFaded : phase === 'rest'
  const dockFade = (1 - clamp(reveal / 0.23, 0, 1)) * (isIdle ? 0.42 : 0.92)
  const glassReach = blend(20, 11, compactFraction) + Math.min(edgeProtrusion, 50) * 0.38
  const stretch = reducedMotion ? 0 : Math.min(reveal * 290, 38)
  const minimumHit = dockOffset > 100 && reveal < 0.08 ? 44 : 56
  const hitWidth = Math.min(width, blend(Math.max(minimumHit, blend(inset + visibleHalf, detailReach, closeBlend) + thickness / 2 + 22), fullHit, towardFull))
  const laneInset = height * (1 - geometry.reach / 100) / 2
  const laneTop = Math.max(0, Math.min(laneInset, centerTop - diameter * crownStretch / 2 - 6))
  const laneBottom = Math.min(height, Math.max(height - laneInset, centerTop + diameter * crownStretch / 2 + 6))
  const hitCenter = blend((laneTop + laneBottom) / 2, fullTop, towardFull)
  const rubberOffset = reducedMotion ? 0 : (26 * rubberTravel) / (Math.abs(rubberTravel) + 52)
  const boundary = rubberTravel < 0 ? 'top' : rubberTravel > 0 ? 'bottom' : undefined
  const dialStyle = {
    '--dial-size': `${diameter}px`,
    '--dial-height-scale': crownStretch,
    '--dial-size-duration': `${sizing || sizeTransition}ms`,
    '--dial-perspective': `${Math.max(1050, diameter * 2.8)}px`,
    '--dial-detail-opacity': closeBlend,
    '--dial-cell-size': `${fullSize}px`,
    '--dial-grid-columns': columns,
    '--dial-grid-rows': rows,
    '--dial-grid-inset': `${gridInset}px`,
    '--dial-grid-top': `${gridTop}px`,
    '--dial-grid-gap': `${gridGap}px`,
    '--dial-tile-label-height': `${tileLabelHeight}px`,
    '--dial-bank-opacity': clamp((towardFull - 0.18) / 0.72, 0, 1),
    '--dial-scene-opacity': (edgeFaded ? 0.46 : 1) * (1 - closeBlend),
    '--dial-fade-duration': position === 0 && !edgeFaded ? '0s' : '.2s',
    '--dial-readout-opacity': clamp((reveal - 0.21) / 0.25, 0, 1) * (1 - towardFull),
    '--dial-inset': `${inset - dockShift}px`,
    '--dial-top': `${centerTop}px`,
    '--dial-track-top': `${trackInset}px`,
    '--dial-track-height': `${trackTravel}px`,
    '--dial-track-progress': `${scrollProgress * 100}%`,
    '--dial-track-opacity': (1 - towardMiddle) * (edgeFaded ? 0.27 : 0.62),
    '--dial-dock-right': `${-dockOffset}px`,
    '--dial-dock-width': `${glassReach + stretch}px`,
    '--dial-dock-opacity': edgePullReady ? Math.max(dockFade, 0.7) : dockFade,
    '--dial-rotation': `${theta}deg`,
    '--dial-spin': `${reducedMotion ? 0 : edgeSpin}deg`,
    '--dial-rubber-y': `${rubberIsScrubbing ? rubberOffset : -rubberOffset}px`,
    '--dial-rubber-spin': `${rubberOffset * 2.2}deg`,
    '--dial-flat-scale': Math.max(0.065, cosine),
    '--dial-thickness': `${thickness}px`,
    '--dial-alpha': clamp(geometry.alpha + (adaptive ? (isIdle ? -0.09 : 0.13) + reveal * 0.08 : 0), 0.08, 1),
    '--dial-hit-right': `${(fullInset - fullHit / 2) * towardFull - dockShift}px`,
    '--dial-hit-width': `${hitWidth}px`,
    '--dial-hit-top': `${hitCenter}px`,
    '--dial-hit-height': `${blend(laneBottom - laneTop, fullHit, towardFull)}px`,
    '--progress-angle': `${scrollProgress * 288}deg`,
  } as CSSProperties

  const writeReveal = useCallback((next: number) => {
    fraction.current = clamp(next, 0, 1)
    setReveal(fraction.current)
  }, [])

  const land = useCallback((next: Position, target = next as number) => {
    clearTimeout(timers.current.settle)
    clearTimeout(timers.current.size)
    setSizing(0)
    setSettling(!reducedMotion)
    setPosition(next)
    writeReveal(target)
    if (next !== 0) setDockProgress(null)
    if (position !== 0 || next !== 0) {
      const compactOnReturn = compactControls && next === 0 && (position === 0.5 || settings.compactSwipe)
      setEdgeSize(compactOnReturn ? 'compact' : 'full')
    }
    if (next !== 1) setCandidate(null)
    if (next !== 0.5) setExpandedDetail(false)
    timers.current.settle = window.setTimeout(() => {
      setSettling(false)
      setLiftedIndex(null)
      setDockProgress(null)
    }, reducedMotion ? 0 : next === 0 ? 345 : 260)
  }, [compactControls, position, reducedMotion, settings.compactSwipe, writeReveal])

  const clearHoldReturn = useCallback(() => {
    clearTimeout(timers.current.release)
    heldReturn.current = null
  }, [])

  useEffect(() => {
    if (!preview || preview === appliedPreview.current || phase !== 'rest') return
    appliedPreview.current = preview
    clearHoldReturn()
    const edge = preview.mode === 'compact' || preview.mode === 'fine'
    const next = edge ? 0 : 0.5
    const detail = preview.mode === 'detail'
    const size = preview.mode === 'compact' ? 'compact' : 'full'
    if (next === position && (edge ? edgeSize === size : expandedDetail === detail)) return
    if (position !== next) land(next)
    else animateSize()
    setExpandedDetail(detail)
    setDetailCursor(null)
    if (edge) setEdgeSize(size)
    wakeEdge()
  }, [animateSize, clearHoldReturn, edgeSize, expandedDetail, land, phase, position, preview, wakeEdge])

  function selectBankItem(item: CrownItem) {
    if (item.id === currentBankId) return
    if (browseViews) browseViews.onSelect(item.id)
    else onSelect(item.id)
  }

  function choose(item: CrownItem) {
    clearHoldReturn()
    setLiftedIndex(bankItems.indexOf(item))
    selectBankItem(item)
    land(0.5)
    input.current?.focus({ preventScroll: true })
  }

  function backToLabels() {
    onManualControl?.()
    clearHoldReturn()
    land(0.5)
    input.current?.focus({ preventScroll: true })
  }

  function resizeEdge(next: 'compact' | 'full') {
    animateSize(compactControls ? manualEdgeTransition : edgeSizeTransition)
    setEdgeSize(next)
  }

  function activate() {
    onManualControl?.()
    clearHoldReturn()
    if (position === 1) {
      const choice = bankItems[candidate ?? bankIndex]
      if (choice) choose(choice)
      return
    }
    if (position === 0.5) {
      animateSize()
      setDetailCursor(null)
      setExpandedDetail(expanded => !expanded)
    } else if (compact && compactControls) resizeEdge('full')
    else if (!compact) resizeEdge('compact')
    wakeEdge()
  }

  function previewCandidate(index: number) {
    if (bankItems.length) setCandidate(clamp(index, 0, bankItems.length - 1))
  }

  function startBankPress(event: ReactPointerEvent<HTMLDivElement>) {
    clearHoldReturn()
    draggedButton.current = null
    if (event.pointerType !== 'touch' || !event.isPrimary || !(event.target instanceof Element)) return
    const button = event.target.closest('button')
    if (button) bankPress.current = { button, pointer: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function finishBankPress(event: ReactPointerEvent<HTMLDivElement>) {
    const press = bankPress.current
    if (!press || event.pointerId !== press.pointer) return
    bankPress.current = null
    // Some mobile browsers omit the click immediately after a captured Crown drag.
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9 ||
        !press.button.contains(document.elementFromPoint(event.clientX, event.clientY))) return
    press.button.click()
    bankActivation.current = { button: press.button, time: event.timeStamp }
  }

  function start(event: ReactPointerEvent<HTMLButtonElement>, sourceIndex?: number) {
    const canZoom = position === 0.5 && expandedDetail
    const opensDetail = position === 0.5 && !expandedDetail && settings.detailGesture === 'pinch'
    const canStretch = settings.pinchHeight && position !== 1 && !compact && !canZoom && !opensDetail
    if (position !== 1 && event.pointerType === 'touch' && event.currentTarget === input.current) {
      if (pinchOrigin.current) return
      const points = touchPoints.current
      if (event.isPrimary) points.set(event.pointerId, { x: event.clientX, y: event.clientY })
      else if (points.size === 1 && gesture.current?.axis === 'pending') {
        const [first] = Array.from(points.values())
        points.set(event.pointerId, { x: event.clientX, y: event.clientY })
        pinchOrigin.current = {
          x: Math.abs(first.x - event.clientX), y: Math.abs(first.y - event.clientY),
          height: heightScale, zoom: settings.dialZoom, canStretch, canZoom, opensDetail,
        }
        event.currentTarget.setPointerCapture(event.pointerId)
        clearTimeout(timers.current.hold)
        gesture.current = null
        setFrozen(null)
        setPhase('scrolling')
        return
      }
    }
    if (!event.isPrimary || event.button !== 0 || gesture.current) return
    onManualControl?.()
    const dialBounds = scene.current?.getBoundingClientRect()
    const grabbedWheel = canZoom || !!dialBounds &&
      event.clientY >= dialBounds.top - 6 && event.clientY <= dialBounds.bottom + 6
    const grabbed = position === 0 && trackTravel > 0 && (grabbedWheel || scrubLane)
    event.currentTarget.setPointerCapture(event.pointerId)
    clearTimeout(timers.current.release)
    clearTimeout(timers.current.settle)
    releaseRubber()
    setSettling(false)
    setLiftedIndex(null)
    setDockProgress(null)
    setFrozen(geometry)
    setPhase('engaged')
    const drag: Gesture = {
      pointer: event.pointerId, capture: event.currentTarget, y: event.clientY, startX: event.clientX,
      startY: event.clientY, startPosition: position, startReveal: fraction.current, startCandidate: candidate ?? bankIndex,
      sourceIndex, trackInset, startedCompact: compact, grabbedWheel, precise: false, axis: 'pending', time: event.timeStamp,
      scrub: grabbed ? {
        progress: scrollProgress,
        travel: Math.max(1, trackTravel),
        overflow: 0,
      } : undefined,
    }
    gesture.current = drag
    if (position === 0.5 || compact) {
      timers.current.hold = window.setTimeout(() => {
        if (gesture.current !== drag || drag.axis !== 'pending') return
        if (drag.startedCompact) {
          drag.holdActivated = true
          drag.precise = true
          if (!scrubLane) drag.scrub = undefined
          return
        }
        heldReturn.current = settings.clutch === 'momentary' ? 0.5 : null
        drag.startPosition = 1
        drag.axis = 'browse'
        land(1)
      }, settings.hold)
    }
  }

  function move(event: ReactPointerEvent<HTMLButtonElement>) {
    const points = touchPoints.current
    if (points.has(event.pointerId)) points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const pinch = pinchOrigin.current
    if (pinch) {
      if (points.size === 2 && points.has(event.pointerId)) {
        const [first, second] = Array.from(points.values())
        const x = Math.abs(first.x - second.x)
        const y = Math.abs(first.y - second.y)
        if (!pinch.axis && pinch.opensDetail) {
          const initial = Math.hypot(pinch.x, pinch.y)
          if (Math.hypot(x, y) - initial < Math.max(14, initial * 0.16)) return
          activate()
          pinch.axis = 'zoom'
          pinch.x = x
          pinch.y = y
          return
        }
        if (!pinch.axis) {
          if (Math.hypot(x - pinch.x, y - pinch.y) < 6) return
          const vertical = y >= x * 1.25 && Math.abs(y - pinch.y) > Math.abs(x - pinch.x) * 1.25
          pinch.axis = pinch.canStretch && vertical ? 'height' : pinch.canZoom ? 'zoom' : 'ignored'
        }
        if (pinch.axis === 'height') {
          onHeightChange(clamp(pinch.height * (y + 28) / (pinch.y + 28), 1, maxPrecisionHeight))
        } else if (pinch.axis === 'zoom') {
          onZoom(clamp(pinch.zoom * Math.hypot(x, y) / Math.max(1, Math.hypot(pinch.x, pinch.y)), 1, maxDialZoom))
        }
      }
      return
    }
    const drag = gesture.current
    if (!drag || event.pointerId !== drag.pointer) return
    const totalX = event.clientX - drag.startX
    const totalY = event.clientY - drag.startY
    const x = Math.abs(totalX)
    const y = Math.abs(totalY)

    if (drag.axis === 'pending') {
      const threshold = drag.startPosition === 0.5 ? Math.max(settings.threshold, dialTapSlop) : settings.threshold
      if (Math.hypot(x, y) < threshold) return
      if (x < y * settings.axisBias && y < x * settings.axisBias && Math.max(x, y) < settings.threshold * 2.5) return
      clearTimeout(timers.current.hold)
      if (drag.startPosition === 1 && x >= y && totalX > 0) {
        bankPress.current = null
        draggedButton.current = event.currentTarget
        drag.sourceIndex ??= bankIndex
        drag.axis = 'reveal'
        setLiftedIndex(drag.sourceIndex)
        const item = bankItems[drag.sourceIndex]
        const destinationProgress = browseViews ? 0 : item ? getItemProgress(item.id) : scrollProgress
        setDockProgress(item && item.id !== currentBankId ? destinationProgress : scrollProgress)
        if (input.current && drag.capture !== input.current) {
          drag.capture = input.current
          drag.capture.setPointerCapture(event.pointerId)
        }
      } else if (drag.sourceIndex !== undefined) {
        bankPress.current = null
        draggedButton.current = event.currentTarget
        drag.axis = 'ignored'
      } else {
        drag.axis = x >= y ? 'reveal' : drag.startPosition === 1 ? 'browse' : drag.scrub ? 'scrub' : 'scroll'
      }
      if (drag.axis === 'reveal') setPhase('revealing')
      if (drag.axis === 'scroll' || drag.axis === 'scrub') setPhase('scrolling')
    }

    // Discard the dead zone once, so crossing it cannot dump a large first
    // scroll delta into a long thread. Filter velocity only, never displacement.
    const movement = event.clientY - drag.y
    const dy = drag.speed === undefined ? Math.sign(movement) * Math.max(0, Math.abs(movement) - settings.threshold) : movement
    const smoothCompactDrag = compactControls && drag.startedCompact && settings.slowScrollGrowth
    const elapsed = Math.max(smoothCompactDrag ? 8 : 1, event.timeStamp - drag.time)
    const sample = Math.min(4, Math.abs(movement) / elapsed)
    const filterTime = smoothCompactDrag ? compactDragMotion.speedFilter : speedFilterTime
    const dragSpeed = blend(drag.speed ?? sample, sample, 1 - Math.exp(-elapsed / filterTime))
    drag.speed = dragSpeed
    if (drag.startPosition === 0 && (!compactControls || smoothCompactDrag) && dy !== 0 && (drag.axis === 'scroll' || drag.axis === 'scrub')) {
      const motion = drag.edgeMotion ??= { precision: 1 - edgeCompactness, travel: 0, slowTime: 0 }
      const sampleTime = Math.min(elapsed, smoothCompactDrag ? 50 : 40)
      motion.travel += Math.abs(movement)
      motion.slowTime = dragSpeed < (motion.slowTime >= precisionEntryTime ? 0.68 : 0.5) ? Math.min(precisionEntryTime, motion.slowTime + sampleTime) : 0
      const speedFraction = clamp((dragSpeed - fineDragSpeed) / (coarseDragSpeed - fineDragSpeed), 0, 1)
      const target = 1 - speedFraction * speedFraction * (3 - 2 * speedFraction)
      const difference = target - motion.precision
      const growing = difference > 0
      if (motion.travel >= precisionEntryTravel && (!growing || motion.slowTime >= precisionEntryTime)) {
        // Ignore small speed changes and let the diameter and scroll gain ease together.
        const deadband = smoothCompactDrag ? compactDragMotion.deadband : 0
        if (Math.abs(difference) > deadband) {
          const duration = growing
            ? (smoothCompactDrag ? compactDragMotion.growth : precisionGrowthTime)
            : (smoothCompactDrag ? compactDragMotion.contraction : dragResponseTime)
          const updateTime = smoothCompactDrag ? Math.min(sampleTime, compactDragMotion.maxUpdate) : sampleTime
          const response = 1 - Math.exp(-updateTime / duration)
          motion.precision = blend(motion.precision, target - Math.sign(difference) * deadband, response)
          setEdgePrecision(motion.precision)
        }
      }
    }
    const dragPrecision = drag.edgeMotion?.precision
    const stretchGain = dragPrecision === undefined || !settings.pinchHeight
      ? precisionFactor
      : 1 / blend(1, settings.precisionHeight, dragPrecision)

    if (drag.axis === 'reveal') {
      const pull = -totalX
      if (drag.startPosition === 0.5 && !expandedDetail && settings.detailGesture === 'swipe' && pull > 0) {
        writeReveal(0.5)
        return
      }
      if (compactControls && drag.startPosition === 0) {
        const amount = clamp((x - settings.threshold) / (swipeCommit + 10 - settings.threshold), 0, 1)
        if (drag.startedCompact) setEdgeSwipe(pull > 0 && settings.compactPull ? amount : 0)
        else setEdgeSwipe(pull < 0 && settings.compactSwipe ? -amount : 0)
      }
      const edgeStretch = drag.startPosition === 0 ? clamp(pull, 0, edgeResistance) * 0.76 : 0
      const compactStretch = drag.startedCompact && !compactControls ? clamp((pull - edgeResistance) / 34, 0, 1) * 18 : 0
      const travel = drag.startPosition === 1 && drag.sourceIndex !== undefined
        ? Math.max(42, document.documentElement.clientWidth - drag.startX - 8)
        : Math.max(100, geometry.size * 0.7)
      const regularPull = pull - (reducedMotion ? 0 : edgeStretch + compactStretch)
      const revealPull = compactControls && drag.startedCompact
        ? Math.max(0, regularPull - (reducedMotion ? swipeCommit : swipeCommit * 0.24))
        : regularPull
      const raw = drag.startReveal + revealPull / travel
      writeReveal(elasticReveal(raw, reducedMotion))
    } else if (drag.axis === 'scroll' && fineSectionTurn) {
      drag.detailStart ??= detailProgress
      rotateDetail(drag.detailStart - totalY / (detailRadius * markTravel * Math.PI / 180))
    } else if (drag.axis === 'scroll' && sectionNavigation) {
      const turn = drag.sectionTurn ??= { from: sectionIndex, index: sectionIndex }
      const index = clamp(turn.from + Math.round(-totalY / sectionStep), 0, sectionItems.length - 1)
      if (index !== turn.index) {
        turn.index = index
        selectSection(index)
      }
    } else if (drag.axis === 'scroll') {
      const speed = Math.max(0, dragSpeed - 0.16)
      const contextGain = contextualGain(dragSpeed)
      const gain = drag.precise ? precisionGain : (1 + Math.min(speed, 3.5) * settings.acceleration) * contextGain
      const edgeGain = dragPrecision === undefined ? 1 : blend(2.2, 0.58, dragPrecision)
      scrollCrown(-dy * settings.sensitivity * gain * edgeGain * stretchGain, true)
    } else if (drag.axis === 'scrub' && drag.scrub) {
      const scrub = drag.scrub
      const gain = drag.precise ? 0.16 : blend(1, 0.16, dragPrecision ?? (compactControls && !drag.startedCompact ? 1 - edgeCompactness : 0))
      const requested = scrub.progress + dy * gain * stretchGain / scrub.travel
      scrub.progress = clamp(requested, 0, 1)
      const overflow = (requested - scrub.progress) * scrub.travel * 3
      scrub.overflow = overflow === 0
        ? 0
        : clamp(Math.sign(overflow) === Math.sign(scrub.overflow) ? scrub.overflow + overflow : overflow, -240, 240)
      onScrollTo(scrub.progress)
      stretchRubber(scrub.overflow, true, true)
    } else if (drag.axis === 'browse') {
      previewCandidate(drag.startCandidate + Math.round(-totalY / 42))
    }
    drag.y = event.clientY
    drag.time = event.timeStamp
  }

  function finish(event: ReactPointerEvent<HTMLButtonElement>, cancel = false) {
    if (touchPoints.current.delete(event.pointerId) && pinchOrigin.current) {
      if (touchPoints.current.size === 0) {
        pinchOrigin.current = null
        onManualControl?.()
        setPhase('rest')
      }
      return
    }
    const drag = gesture.current
    if (!drag || drag.pointer !== event.pointerId || drag.capture !== event.currentTarget) return
    onManualControl?.()
    gesture.current = null
    clearTimeout(timers.current.hold)
    releaseRubber()
    setFrozen(null)
    setPhase('rest')
    setEdgeSwipe(0)
    if (drag.axis === 'reveal') {
      if (!cancel) clearHoldReturn()
      if (!cancel && drag.startPosition === 0.5 && !expandedDetail && settings.detailGesture === 'swipe' &&
        drag.startX - event.clientX >= Math.max(28, settings.threshold + 8)) {
        writeReveal(0.5)
        activate()
        return
      }
      const item = drag.sourceIndex === undefined ? undefined : bankItems[drag.sourceIndex]
      const atEdge = drag.startPosition === 1 && event.clientX - drag.startX >= dockCommitDistance &&
        event.clientX >= document.documentElement.clientWidth - edgeDropZone && fraction.current < 0.32
      const next = cancel ? drag.startPosition : atEdge ? 0 : positionFor(fraction.current)
      if (!cancel && next !== 1 && item && item.id !== currentBankId) {
        selectBankItem(item)
        input.current?.focus({ preventScroll: true })
      }
      const growAtEdge = !cancel && next === 0 && drag.startPosition === 0 && drag.startedCompact && fraction.current >= edgeGrowthStart
      if (compactControls && next === 0 && drag.startPosition === 0) {
        const pull = drag.startX - event.clientX
        const opens = !cancel && settings.compactPull && pull >= swipeCommit
        const tucks = !cancel && settings.compactSwipe && pull <= -swipeCommit
        animateSize(manualEdgeTransition)
        if (opens) setEdgeSize('full')
        if (tucks) setEdgeSize('compact')
        writeReveal(drag.startReveal)
      } else {
        land(next, cancel ? drag.startReveal : next)
        if (!compactControls && growAtEdge) setEdgeSize('medium')
      }
    } else if (drag.edgeMotion) {
      setEdgePrecision(null)
      const holdFineSize = compactControls && !cancel && drag.edgeMotion.precision >= compactDragMotion.latchThreshold
      if (holdFineSize) resizeEdge('full')
      else {
        animateSize(edgeReleaseTransition)
        if (settings.compactIdle) setEdgeSize('compact')
      }
    } else if (drag.axis === 'pending' && !cancel && !drag.holdActivated && drag.grabbedWheel && drag.startPosition !== 1) {
      if (drag.startPosition === 0.5) {
        if (expandedDetail || settings.detailGesture === 'tap') activate()
      } else if (!compactControls || settings.compactTap) activate()
    }
    const returnTo = heldReturn.current
    if (returnTo !== null) {
      timers.current.release = window.setTimeout(() => {
        heldReturn.current = null
        land(returnTo)
      }, settings.tolerance)
    }
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        clearHoldReturn()
        if (event.key === 'ArrowRight' && position === 0) {
          if (compactControls) resizeEdge('compact')
          else activate()
          break
        }
        land(positionFor(position + (event.key === 'ArrowLeft' ? 0.5 : -0.5)))
        break
      case '+':
      case '=':
      case '-':
        if (position !== 0.5 || !expandedDetail) return
        onZoom(clamp(settings.dialZoom * (event.key === '-' ? 0.8 : 1.25), 1, maxDialZoom))
        break
      case 'ArrowUp':
      case 'ArrowDown': {
        const direction = event.key === 'ArrowDown' ? 1 : -1
        if (position === 1) {
          clearHoldReturn()
          previewCandidate((candidate ?? bankIndex) + direction)
        } else if (sectionNavigation) selectSection(sectionIndex + direction)
        else scrollCrown(direction * 40 * precisionFactor)
        break
      }
      case 'PageUp':
      case 'PageDown':
        if (sectionNavigation) selectSection(sectionIndex + (event.key === 'PageDown' ? 1 : -1))
        else if (position !== 1) scrollCrown(event.key === 'PageDown' ? 260 : -260)
        break
      case 'Home':
      case 'End':
        if (position === 1) return
        releaseRubber()
        if (sectionNavigation) selectSection(event.key === 'Home' ? 0 : sectionItems.length - 1)
        else onScrollTo(event.key === 'Home' ? 0 : 1)
        break
      case ' ':
      case 'Enter':
        activate()
        break
      case 'Escape':
        clearHoldReturn()
        land(position === 1 ? 0.5 : 0)
        break
      default:
        return
    }
    onManualControl?.()
    wakeEdge()
    event.preventDefault()
  }

  useEffect(() => {
    const element = input.current
    if (!element) return
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey && event.deltaY < 0 && position === 0.5 && !expandedDetail && settings.detailGesture === 'pinch') {
        event.preventDefault()
        onManualControl?.()
        animateSize()
        setDetailCursor(null)
        setExpandedDetail(true)
        wakeEdge()
        return
      }
      if (event.ctrlKey && position === 0.5 && expandedDetail) {
        event.preventDefault()
        onManualControl?.()
        onZoom(clamp(settings.dialZoom * Math.exp(-event.deltaY * 0.012), 1, maxDialZoom))
        return
      }
      if (event.ctrlKey || event.deltaY === 0 || gesture.current || position === 1) return
      event.preventDefault()
      onManualControl?.()
      wakeEdge()
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1
      if (fineSectionTurn) {
        rotateDetail(detailProgress + event.deltaY * scale / (detailRadius * markTravel * Math.PI / 180))
      } else if (sectionNavigation) {
        const turn = wheelTurn.current
        if (event.timeStamp - turn.time > 180) turn.distance = 0
        turn.time = event.timeStamp
        turn.distance += event.deltaY * scale
        const steps = Math.trunc(turn.distance / sectionStep)
        if (steps !== 0) {
          turn.distance -= steps * sectionStep
          const next = clamp(sectionIndex + steps, 0, sectionItems.length - 1)
          if (next !== sectionIndex) selectSection(next)
        }
      } else scrollCrown(event.deltaY * scale * settings.sensitivity * precisionFactor / (expandedDetail ? settings.dialZoom : 1))
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [animateSize, detailProgress, detailRadius, onManualControl, expandedDetail, fineSectionTurn, onZoom, position, precisionFactor, rotateDetail, scrollCrown,
    settings.detailGesture, settings.dialZoom, settings.sensitivity, wakeEdge, sectionNavigation, sectionIndex, sectionItems.length, sectionStep, selectSection])

  function contextualGain(speed: number) {
    const zoomGain = position === 0.5 && expandedDetail ? 1 / settings.dialZoom : 1
    if (!settings.contextPrecision || speed >= 0.55 || context === 'idle') return zoomGain
    const distance = Math.min(...items.map(item => Math.abs(getItemProgress(item.id) - scrollProgress)))
    const closeness = 1 - clamp(distance / 0.045, 0, 1)
    const deliberateness = 1 - clamp(speed / 0.55, 0, 1)
    return zoomGain * (1 - 0.44 * closeness * deliberateness)
  }

  const detailLevel = settings.dialZoom >= 4 ? 3 : settings.dialZoom >= 1.25 ? 2 : 1
  const activeMark = expandedDetail && sectionDetail ? sectionDetail.selectedId :
    threadMarks?.reduce<string | undefined>((id, mark) =>
      mark.progress <= scrollProgress + 0.001 ? mark.id : id, undefined) ?? displayItem?.id
  const marks = expandedDetail ? sectionDetail?.marks ?? threadMarks ?? items.map(item => ({ ...item, progress: getItemProgress(item.id) })) : []
  const modeLabel = position === 1 ? (browseViews ? 'View Switcher' : 'Thread Switcher')
    : position === 0.5 ? (expandedDetail ? previewModeLabels.detail : previewModeLabels.labeled)
      : compact ? previewModeLabels.compact : previewModeLabels.fine
  const previewLabel = position === 1 && candidate !== null ? bankItems[candidate]?.label : undefined

  return (
    <div className="adaptive-crown" style={dialStyle} data-material={settings.material}
      data-section-navigation={Boolean(sectionNavigation)} data-motion={reducedMotion ? 'reduced' : 'full'} data-settling={settling} data-sizing={sizing > 0 && !reducedMotion} data-detail-size={expandedDetail ? 'large' : 'regular'} data-edge-faded={edgeFaded}
      data-crown-size={edgePrecision !== null ? (edgePrecision < 0.1 ? 'compact' : edgePrecision < 0.85 ? 'medium' : 'full') : position === 0 ? edgeSize : 'full'} data-edge-pull-ready={edgePullReady} data-boundary={boundary} data-rubber-return={rubberReturning}
      data-height-scale={crownStretch.toFixed(2)} data-closeup={closeBlend > 0.12} data-detail-level={detailLevel} data-dial-zoom={settings.dialZoom.toFixed(2)}
      data-phase={phase} data-bank-open={showBank} data-position={positionName[position].toLowerCase()} data-reveal={Math.round(reveal * 100)} data-angle={theta.toFixed(1)}>
      <p className="sr-only" id={help}>Slide up or down to scroll. {compactControls ? <>
        {settings.compactTap && 'Tap the edge Crown to change its size. '}
        {settings.compactPull && 'Pull slightly left to hold the Crown open for fine scrolling. '}
        {settings.compactSwipe && 'Swipe right to tuck it away. '}
        Press Enter on the edge Crown to change its size.{' '}
      </> : 'Tap the edge Crown to tuck it away. '}{(!compactControls || settings.slowScrollGrowth) && 'Move quickly to cover more of the page. Slow down to expand the compact Crown for finer scrolling. '}Drag farther left or use the left arrow to reach the labeled dial and then {browseViews ? 'switch views' : 'browse neighboring dials'}. {sectionDetail && 'In the Labeled Dial, turn or press Up or Down to choose a category. '} {detailGestureHints[settings.detailGesture]} from the Labeled Dial. Enter also opens or closes details. {settings.pinchHeight && 'Spread two fingers vertically outside the Detail Dial to stretch the Crown. '}On the Detail Dial, pinch or use plus and minus to reveal finer marks.</p>
      <span className="sr-only" id={scrollReadout}>{Math.round(scrollProgress * 100)} percent scrolled</span>
      <span className="sr-only" role="status">{boundary === 'top' ? 'Start of content' : boundary === 'bottom' ? 'End of content' : [modeLabel, previewLabel].filter(Boolean).join(' · ')}</span>
      {showModeLabel && position !== 1 && <div className="crown-mode-label" aria-hidden="true">
        <strong>{modeLabel}</strong>
        {position === 0.5 && <span>{expandedDetail ? 'Tap the dial to close' : detailGestureHints[settings.detailGesture]}</span>}
      </div>}
      <div className="dial-track" aria-hidden="true" />
      <div className="dial-dock" aria-hidden="true" />
      <span className="dial-handle" aria-hidden="true"><ChevronLeft size={12} /></span>
      <div className="dial-bank-backdrop" aria-hidden="true" />
      <div className="dial-window" aria-hidden="true"><div className="dial-scene" ref={scene}>
        <div className="dial-object">
          <div className="dial-rotor">
            {rimFlutes.map(({ angle, light }) => (
              <div key={angle} className="dial-flute" style={{ '--flute-angle': `${angle}deg`, '--flute-light': light } as CSSProperties} />
            ))}
            <div className="dial-face dial-back" />
            <div className="dial-face dial-front" />
          </div>
          <div className="dial-face dial-readout">
            <div className="dial-ticks" />
            {(threadMarks ?? items).map(item => <div className="dial-mark-position" key={item.id}
              style={{ '--mark-angle': `${36 + clamp(item.progress, 0, 1) * markTravel}deg` } as CSSProperties}>
              <i className="dial-mark" data-kind={item.kind} data-current={item.id === activeMark} />
              {sectionNavigation && !expandedDetail && item.id !== activeMark && <span className="dial-category-label">{item.label}</span>}
            </div>)}
            <div className="dial-center">
              <span>{displayItem?.kind ?? 'Crown'}</span>
              <strong>{displayItem?.label ?? 'Crown'}</strong>
              <small>{String(Math.round(progress * 100)).padStart(2, '0')}%</small>
            </div>
          </div>
        </div>
      </div></div>
      {closeBlend > 0 && <DetailDial width={width} height={height} centerY={centerTop}
        rimX={width - detailReach} radius={detailRadius} faceRatio={cosine / crownStretch}
        readoutY={sectionNavigation ? height * 0.27 : centerTop}
        focus={detailProgress} activeId={activeMark} marks={marks} zoom={settings.dialZoom}
        opacity={closeBlend} thickness={thickness} />}
      <button className="dial-hit" aria-label="Adaptive Crown dial" aria-describedby={`${help} ${scrollReadout}`} aria-expanded={showBank}
        aria-controls={showBank ? explorer : undefined} ref={input}
        onPointerDown={start} onPointerMove={move} onPointerUp={event => finish(event)}
        onLostPointerCapture={event => finish(event, true)} onPointerCancel={event => finish(event, true)}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setHovering(true) }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setHovering(false) }}
        onFocus={wakeEdge}
        onKeyDown={keyboard} onClick={event => { if (event.detail === 0) activate() }} />
      {sectionNavigation && <div className="dial-section-controls" role="group" aria-label="Crown section navigation">
        <button type="button" aria-label={expandedDetail ? 'Previous setting' : 'Previous category'}
          disabled={sectionIndex === 0} onClick={() => selectSection(sectionIndex - 1)}><ChevronUp size={17} /></button>
        <button type="button" className="dial-section-level" aria-pressed={expandedDetail} onClick={activate}>
          <span>{expandedDetail ? 'Show categories' : 'Show details'}</span>
          <strong>{sectionItems[sectionIndex]?.label}</strong>
          <span className="sr-only">{expandedDetail ? 'Show categories' : 'Show individual settings'}</span>
        </button>
        <button type="button" aria-label={expandedDetail ? 'Next setting' : 'Next category'}
          disabled={sectionIndex === sectionItems.length - 1} onClick={() => selectSection(sectionIndex + 1)}><ChevronDown size={17} /></button>
      </div>}
      {position === 0.5 && expandedDetail && <div className="dial-zoom" ref={detailControls} aria-label="Dial zoom" role="group">
        <button type="button" aria-label="Zoom out on dial" disabled={settings.dialZoom <= 1} onClick={() => {
          onManualControl?.()
          onZoom(clamp(settings.dialZoom * 0.8, 1, maxDialZoom))
        }}><Minus size={16} /></button>
        <output aria-label="Dial zoom level">{settings.dialZoom.toFixed(1)}×</output>
        <button type="button" aria-label="Zoom in on dial" disabled={settings.dialZoom >= maxDialZoom} onClick={() => {
          onManualControl?.()
          onZoom(clamp(settings.dialZoom * 1.25, 1, maxDialZoom))
        }}><Plus size={16} /></button>
      </div>}
      {(position === 1 || towardFull > 0.18) && (
        <div className="dial-bank" id={explorer} aria-label={browseViews ? "Choose a Crown view" : "Neighboring Crown dials"} role="group" aria-hidden={!showBank}
          onPointerDown={startBankPress} onPointerUp={finishBankPress}
          onPointerCancel={event => { if (bankPress.current?.pointer === event.pointerId) bankPress.current = null }}
          onClickCapture={event => {
            if (event.detail > 0 && event.target instanceof Node && draggedButton.current?.contains(event.target)) {
              event.preventDefault()
              event.stopPropagation()
              return
            }
            const activated = bankActivation.current
            if (!activated || event.detail === 0 || !(event.target instanceof Element) ||
                !activated.button.contains(event.target) || event.timeStamp - activated.time > 650) return
            const click = event.nativeEvent as PointerEvent
            if (click.pointerType && click.pointerType !== 'touch') return
            event.preventDefault()
            event.stopPropagation()
          }}
          onFocus={clearHoldReturn}
          onKeyDown={event => { if (event.key === 'Escape') backToLabels() }}>
          <header>
            <strong className="dial-bank-title">{modeLabel}</strong>
            <span>{browseViews ? 'Tap a view or drag it right' : 'Tap for detail or drag right'}</span>
            <button type="button" disabled={!showBank} aria-label="Back to Labeled Dial" onClick={backToLabels}><ChevronRight size={17} /></button>
          </header>
          <div className="dial-bank-items">
            {bankItems.map((item, index) => (
              <button key={item.id} type="button" disabled={!showBank && index !== liftedIndex} aria-current={index === bankIndex ? (browseViews ? 'page' : 'location') : undefined}
                data-wheel-slot={index === wheelIndex} data-preview={index === candidate || index === liftedIndex} onClick={() => choose(item)}
                onPointerDown={event => start(event, index)} onPointerMove={move} onPointerUp={event => finish(event)}
                onLostPointerCapture={event => finish(event, true)} onPointerCancel={event => finish(event, true)}>
                {index !== wheelIndex && <span className="neighbor-dial" data-kind={item.kind} aria-hidden="true" />}
                <span className="dial-tile-label">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
