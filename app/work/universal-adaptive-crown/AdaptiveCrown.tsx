import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { CrownContext, CrownItem, CrownSettings } from './crownConfig'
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

type Geometry = { size: number; edge: number; alpha: number; angle: number; thickness: number; reach: number }
type Gesture = {
  pointer: number
  x: number
  y: number
  startX: number
  startY: number
  startReveal: number
  startCandidate: number
  startedClutched: boolean
  axis: 'pending' | 'reveal' | 'scroll' | 'browse-x' | 'browse-y'
  time: number
}

type Props = {
  items: readonly CrownItem[]
  selectedId: string
  settings: CrownSettings
  width: number
  height: number
  progress: number
  context?: CrownContext
  reducedMotion?: boolean
  onSelect: (id: string) => void
  onScrollBy: (pixels: number) => void
}

export function AdaptiveCrown({
  items, selectedId, settings, width, height, progress, context = 'idle',
  reducedMotion = false, onSelect, onScrollBy,
}: Props) {
  const selectedIndex = Math.max(0, items.findIndex(item => item.id === selectedId))
  const [reveal, setReveal] = useState(0)
  const [candidate, setCandidate] = useState<number | null>(null)
  const [phase, setPhase] = useState<'rest' | 'engaged' | 'scrolling' | 'revealing' | 'clutch'>('rest')
  const [frozen, setFrozen] = useState<Geometry | null>(null)
  const [settling, setSettling] = useState(false)
  const gesture = useRef<Gesture | null>(null)
  const timers = useRef({ hold: 0, release: 0, settle: 0 })
  const input = useRef<HTMLButtonElement>(null)
  const fraction = useRef(0)
  const clutchIndex = useRef<number | null>(null)
  const help = useId()
  const explorer = useId()

  useEffect(() => {
    const pending = timers.current
    return () => Object.values(pending).forEach(clearTimeout)
  }, [])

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
  const opening = fraction.current
  const theta = blend(geometry.angle, 0, reveal)
  const visibleHalf = geometry.size / 2 * Math.cos(theta * Math.PI / 180)
  const inset = blend(geometry.edge - visibleHalf, geometry.size / 2 + 14, reveal)
  const scrollProgress = clamp(progress, 0, 1)
  const dialStyle = {
    '--dial-size': `${geometry.size}px`,
    '--dial-inset': `${inset}px`,
    '--dial-rotation': `${theta}deg`,
    '--dial-spin': `${reducedMotion ? 0 : scrollProgress * 1080}deg`,
    '--dial-flat-scale': Math.max(0.065, Math.cos(theta * Math.PI / 180)),
    '--dial-thickness': `${geometry.thickness}px`,
    '--dial-alpha': clamp(geometry.alpha + (adaptive ? (phase === 'rest' ? -0.09 : 0.13) + reveal * 0.08 : 0), 0.08, 1),
    '--dial-hit-width': `${Math.min(width, Math.max(56, inset + visibleHalf + geometry.thickness / 2 + 8))}px`,
    '--dial-reach': `${geometry.reach}%`,
    '--progress-angle': `${scrollProgress * 288}deg`,
  } as CSSProperties

  function writeReveal(next: number) {
    fraction.current = clamp(next, 0, 1)
    setReveal(fraction.current)
  }

  function writeCandidate(next: number | null) {
    clutchIndex.current = next
    setCandidate(next)
  }

  function animateReveal(next: number) {
    clearTimeout(timers.current.settle)
    setSettling(!reducedMotion)
    writeReveal(next)
    timers.current.settle = window.setTimeout(() => setSettling(false), 260)
  }

  function closeClutch(restoreFocus = false) {
    clearTimeout(timers.current.hold)
    clearTimeout(timers.current.release)
    writeCandidate(null)
    setPhase('rest')
    animateReveal(0)
    if (!gesture.current) setFrozen(null)
    if (restoreFocus) input.current?.focus()
  }

  function openClutch(index = selectedIndex) {
    if (!items.length) return
    clearTimeout(timers.current.release)
    writeCandidate(index)
    setPhase('clutch')
    animateReveal(1)
  }

  function applyCandidate() {
    const item = clutchIndex.current === null ? undefined : items[clutchIndex.current]
    if (!item) return
    onSelect(item.id)
    closeClutch(true)
  }

  function queueRelease() {
    clearTimeout(timers.current.release)
    if (settings.clutch === 'momentary') {
      timers.current.release = window.setTimeout(() => closeClutch(), settings.tolerance)
    }
  }

  function changeCandidate(next: number) {
    if (items.length) writeCandidate(clamp(next, 0, items.length - 1))
  }

  function start(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    clearTimeout(timers.current.release)
    clearTimeout(timers.current.settle)
    setSettling(false)
    setFrozen(geometry)
    const explored = clutchIndex.current !== null
    gesture.current = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX,
      startY: event.clientY, startReveal: opening, startCandidate: clutchIndex.current ?? selectedIndex,
      startedClutched: explored, axis: 'pending', time: event.timeStamp,
    }
    if (!explored) {
      setPhase('engaged')
      writeReveal(Math.max(0.07, opening))
      timers.current.hold = window.setTimeout(() => {
        if (gesture.current?.axis === 'pending') openClutch()
      }, settings.hold)
    }
  }

  function move(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = gesture.current
    if (!drag || event.pointerId !== drag.pointer) return
    const totalX = event.clientX - drag.startX
    const totalY = event.clientY - drag.startY
    const x = Math.abs(totalX)
    const y = Math.abs(totalY)

    if (drag.axis === 'pending') {
      if (Math.hypot(x, y) < settings.threshold) return
      if (x < y * settings.axisBias && y < x * settings.axisBias && Math.max(x, y) < settings.threshold * 2.5) return
      clearTimeout(timers.current.hold)
      drag.axis = clutchIndex.current !== null ? (x >= y ? 'browse-x' : 'browse-y') : x >= y ? 'reveal' : 'scroll'
      if (drag.axis === 'reveal') setPhase('revealing')
      if (drag.axis === 'scroll') setPhase('scrolling')
    }

    if (drag.axis === 'reveal') {
      writeReveal(drag.startReveal - totalX / Math.max(100, geometry.size * 0.7))
    } else if (drag.axis === 'scroll') {
      const dy = event.clientY - drag.y
      const elapsed = Math.max(8, event.timeStamp - drag.time)
      const speed = Math.max(0, Math.abs(dy) / elapsed - 0.16)
      onScrollBy(-dy * settings.sensitivity * (1 + Math.min(speed, 3.5) * settings.acceleration))
    } else {
      const travel = drag.axis === 'browse-y' ? -totalY : -totalX
      changeCandidate(drag.startCandidate + Math.round(travel / 42))
    }
    drag.y = event.clientY
    drag.time = event.timeStamp
  }

  function finish(event: ReactPointerEvent<HTMLButtonElement>, cancel = false) {
    const drag = gesture.current
    if (!drag || drag.pointer !== event.pointerId) return
    gesture.current = null
    clearTimeout(timers.current.hold)
    setFrozen(null)
    if (clutchIndex.current !== null) {
      // A fresh tap within the grace period lets the reviewer use the choice buttons at their own pace.
      if (drag.startedClutched && drag.axis === 'pending' && !cancel) clearTimeout(timers.current.release)
      else queueRelease()
      return
    }
    setPhase('rest')
    if (cancel || drag.axis === 'scroll') animateReveal(drag.startReveal)
    else if (drag.axis === 'pending') animateReveal(drag.startReveal > 0.5 ? 0 : 1)
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const direction = event.key === 'ArrowLeft' ? 1 : -1
        if (candidate !== null) changeCandidate(candidate + direction)
        else animateReveal(opening + direction * 0.2)
        break
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        const direction = event.key === 'ArrowDown' ? 1 : -1
        if (candidate !== null) changeCandidate(candidate + direction)
        else onScrollBy(direction * 40)
        break
      }
      case 'PageUp':
      case 'PageDown':
        onScrollBy(event.key === 'PageDown' ? 260 : -260)
        break
      case ' ':
        if (candidate !== null) applyCandidate()
        else openClutch()
        break
      case 'Enter':
        if (candidate !== null) applyCandidate()
        else animateReveal(opening > 0.5 ? 0 : 1)
        break
      case 'Escape':
        closeClutch()
        break
      default:
        return
    }
    event.preventDefault()
  }

  useEffect(() => {
    const resetOutside = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('.adaptive-crown') && !gesture.current) {
        if (clutchIndex.current !== null && settings.clutch === 'sustained') return
        if (clutchIndex.current === null && fraction.current > 0) {
          fraction.current = 0
          setReveal(0)
          setPhase('rest')
        }
      }
    }
    window.addEventListener('pointerdown', resetOutside)
    return () => window.removeEventListener('pointerdown', resetOutside)
  }, [settings.clutch])

  useEffect(() => {
    const element = input.current
    if (!element) return
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.deltaY === 0 || gesture.current || clutchIndex.current !== null) return
      event.preventDefault()
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1
      onScrollBy(event.deltaY * scale * settings.sensitivity)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [onScrollBy, settings.sensitivity])

  return (
    <div className="adaptive-crown" style={dialStyle} data-material={settings.material}
      data-motion={reducedMotion ? 'reduced' : 'full'} data-settling={settling}
      data-phase={phase} data-reveal={Math.round(reveal * 100)} data-angle={theta.toFixed(1)}>
      <p className="sr-only" id={help}>Drag left to reveal the dial. Drag vertically to turn it and scroll. Hold to browse checkpoints, then confirm your choice. With a keyboard, use the arrow keys, Space to browse, Enter to confirm, and Escape to close.</p>
      <div className="dial-scene" aria-hidden="true">
        <div className="dial-object">
          <div className="dial-rotor">
            {rimFlutes.map(({ angle, light }) => (
              <div key={angle} className="dial-flute" style={{ '--flute-angle': `${angle}deg`, '--flute-light': light } as CSSProperties} />
            ))}
            <div className="dial-face dial-back" />
            <div className="dial-face dial-front" />
          </div>
          <div className="dial-face dial-display">
            <div className="dial-ticks" />
            {items.map(item => <div className="dial-mark-position" key={item.id}
              style={{ '--mark-angle': `${36 + clamp(item.progress, 0, 1) * 288}deg` } as CSSProperties}>
              <i className="dial-mark" data-kind={item.kind} data-current={item.id === (items[candidate ?? selectedIndex]?.id)} />
            </div>)}
            <div className="dial-center">
              <span>{items[candidate ?? selectedIndex]?.kind ?? 'Crown'}</span>
              <strong>{items[candidate ?? selectedIndex]?.label ?? 'Crown'}</strong>
              <small>{String(Math.round(progress * 100)).padStart(2, '0')}%</small>
            </div>
          </div>
        </div>
      </div>
      <button className="dial-hit" aria-label="Adaptive Crown dial" aria-describedby={help} aria-expanded={candidate !== null}
        aria-controls={candidate === null ? undefined : explorer} ref={input}
        onPointerDown={start} onPointerMove={move} onPointerUp={event => finish(event)}
        onLostPointerCapture={event => finish(event, true)} onPointerCancel={event => finish(event, true)}
        onKeyDown={keyboard} onClick={event => { if (event.detail === 0) animateReveal(opening > 0.5 ? 0 : 1) }}>
        <span className="dial-handle" aria-hidden="true"><ChevronLeft size={12} /></span>
      </button>
      {candidate !== null && items[candidate] && (
        <div className="dial-explorer" id={explorer} aria-label="Browse Crown checkpoints"
          onPointerDown={() => clearTimeout(timers.current.release)}
          onPointerEnter={event => { if (event.pointerType === 'mouse') clearTimeout(timers.current.release) }}
          onFocus={() => clearTimeout(timers.current.release)}
          onKeyDown={event => { if (event.key === 'Escape') closeClutch(true) }}>
          <div className="explorer-header"><span>CLUTCH DISENGAGED</span><button aria-label="Close checkpoint browser" onClick={() => closeClutch(true)}><X size={15} /></button></div>
          <div className="explorer-options">
            <button className="neighbor-dial" aria-label="Previous checkpoint" disabled={candidate === 0} onClick={() => changeCandidate(candidate - 1)}><ChevronLeft size={17} /></button>
            <div aria-live="polite"><small>{items[candidate].kind}</small><strong>{items[candidate].label}</strong></div>
            <button className="neighbor-dial" aria-label="Next checkpoint" disabled={candidate === items.length - 1} onClick={() => changeCandidate(candidate + 1)}><ChevronRight size={17} /></button>
          </div>
          <button className="explorer-confirm" onClick={applyCandidate}><Check size={15} /> Go to checkpoint</button>
        </div>
      )}
    </div>
  )
}
