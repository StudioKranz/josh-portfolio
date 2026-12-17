import type { CrownItem } from './crownConfig'

type Props = {
  width: number
  height: number
  centerY: number
  rimX: number
  radius: number
  faceRatio: number
  readoutY: number
  focus: number
  activeId?: string
  marks: readonly CrownItem[]
  zoom: number
  opacity: number
  thickness: number
}

type Mark = { id: string; label: string; progress: number; level: 0 | 1 | 2; strong?: boolean }
const turn = 2 * Math.PI
const markTravel = turn * 0.8
const labelGap = 23

function expandMarks(items: readonly CrownItem[], zoom: number): Mark[] {
  return items.flatMap((item, index) => {
    const marks: Mark[] = [{
      id: item.id, label: item.label, progress: item.progress,
      level: 0, strong: item.kind !== 'Note',
    }]
    const next = items[index + 1]
    const details = item.details ?? []
    if (!next || !details.length || zoom < 1.25) return marks
    const spacing = (next.progress - item.progress) / (details.length + 1)
    details.forEach((label, detailIndex) => {
      if (zoom < 2 && detailIndex !== 0) return
      const progress = item.progress + spacing * (detailIndex + 1)
      marks.push({ id: `${item.id}-${detailIndex}`, label, progress, level: 1 })
      if (zoom < 4) return
      const subheadings = item.subdetails?.[label] ?? []
      subheadings.forEach((subheading, subIndex) => {
        if (zoom < 8 && subIndex !== 0) return
        marks.push({
          id: `${item.id}-${detailIndex}-${subIndex}`, label: subheading, level: 2,
          progress: progress + spacing * (subIndex + 1) / (subheadings.length + 1),
        })
      })
    })
    return marks
  })
}

export function DetailDial({ width, height, centerY, rimX, radius, faceRatio, readoutY,
  focus, activeId, marks, zoom, opacity, thickness }: Props) {
  const top = Math.max(0, centerY - radius)
  const bottom = Math.min(height, centerY + radius)
  const xRadius = radius * faceRatio
  const xAt = (angle: number) => rimX + xRadius * (1 - Math.cos(angle))
  const angleAt = (y: number) => Math.asin(Math.max(-1, Math.min(1, (y - centerY) / radius)))
  const angleMin = angleAt(top)
  const angleMax = angleAt(bottom)
  const readoutAngle = angleAt(Math.max(centerY - radius * 0.62, Math.min(centerY + radius * 0.62, readoutY)))
  const rimWidth = Math.max(5, thickness * 0.64)
  // Only the visible part of the ellipse is painted, even when the radius is many screens wide.
  const arc = Array.from({ length: 65 }, (_, index) => {
    const angle = angleMin + index / 64 * (angleMax - angleMin)
    return { x: xAt(angle), y: centerY + radius * Math.sin(angle) }
  })
  const point = (x: number, y: number) => `${x.toFixed(2)}px ${y.toFixed(2)}px`
  const edge = (offset: number) => arc.map(({ x, y }) => point(Math.min(x + offset, width), y))
  const band = (outer: number, inner: number) => `polygon(${[...edge(outer), ...edge(inner).reverse()].join(',')})`
  const face = `polygon(${[...edge(0), point(width, bottom), point(width, top)].join(',')})`

  // Increase the angular tick density as the arc opens, with a viewport-sized drawing budget.
  const interval = Math.max(turn / (48 * 2 ** Math.round(Math.log2(zoom))), (angleMax - angleMin) / 127)
  const origin = readoutAngle - focus * markTravel
  const firstTick = Math.ceil((angleMin - origin) / interval)
  const tickCount = Math.min(128, Math.max(0, Math.floor((angleMax - origin) / interval) - firstTick + 1))
  const ticks = Array.from({ length: tickCount }, (_, index) => {
    const angle = origin + (firstTick + index) * interval
    return { x: xAt(angle), y: centerY + radius * Math.sin(angle), strong: (firstTick + index) % 4 === 0 }
  }).filter(tick => tick.x + rimWidth < width)

  const visibleMarks = expandMarks(marks, zoom).flatMap(mark => {
    const raw = origin + mark.progress * markTravel
    const angle = Math.atan2(Math.sin(raw), Math.cos(raw))
    if (angle < angleMin || angle > angleMax) return []
    const x = xAt(angle) + rimWidth
    const y = centerY + radius * Math.sin(angle)
    return x < width - 46 && y > 10 && y < height - 10 ? [{ ...mark, x, y }] : []
  })
  visibleMarks.sort((a, b) =>
    Number(b.id === activeId) - Number(a.id === activeId) || a.level - b.level || Number(b.strong) - Number(a.strong))
  const labels: typeof visibleMarks = []
  for (const mark of visibleMarks) {
    if (labels.every(label => Math.abs(label.y - mark.y) >= labelGap)) labels.push(mark)
  }

  return <div className="detail-dial" aria-hidden="true" style={{ opacity }}
    data-radius={radius.toFixed(2)} data-rim-x={rimX.toFixed(2)}>
    <div className="detail-dial-face" style={{ clipPath: face }} />
    <div className="detail-dial-rim" style={{ clipPath: band(0, rimWidth) }} />
    <div className="detail-dial-bevel" style={{ clipPath: band(rimWidth * 0.18, rimWidth * 0.39) }} />
    <div className="detail-dial-lip" style={{ clipPath: band(rimWidth * 0.83, rimWidth + 2) }} />
    {ticks.map((tick, index) => <i className="detail-dial-tick" key={firstTick + index}
      data-major={tick.strong} style={{ left: tick.x + rimWidth + 1, top: tick.y }} />)}
    {labels.map(mark => <span className="detail-dial-label" key={mark.id}
      data-level={mark.level} data-major={mark.strong || undefined} data-current={mark.id === activeId}
      style={{ left: mark.x + 17, top: mark.y, maxWidth: `min(29ch, ${width - mark.x - 20}px)` }}>{mark.label}</span>)}
  </div>
}
