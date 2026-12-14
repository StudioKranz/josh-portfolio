'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, AudioLines, Moon, SlidersHorizontal, Sun } from 'lucide-react'
import { AdaptiveCrown } from '../work/universal-adaptive-crown/AdaptiveCrown'
import { Tuning, readSettings } from '../work/universal-adaptive-crown/CrownLab'
import { defaultSettings } from '../work/universal-adaptive-crown/crownConfig'
import type { CrownItem } from '../work/universal-adaptive-crown/crownConfig'
import { threads } from './threads'
import './reader.css'

const topics = threads.map(({ id, label }, i): CrownItem => ({
  id, label, kind: 'Topic', progress: i / (threads.length - 1),
}))

export default function Reader() {
  const [thread, setThread] = useState(threads[0])
  const [settings, setSettings] = useState(defaultSettings)
  const [light, setLight] = useState(false)
  const [tuning, setTuning] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [size, setSize] = useState({ width: 390, height: 740 })
  const [marks, setMarks] = useState<CrownItem[]>([])
  const [progress, setProgress] = useState(0)
  const rail = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const saved = useRef(new Map<string, number>())
  const fraction = useRef(0)

  useEffect(() => {
    setSettings(readSettings())
    try { setLight((localStorage.getItem('mindhub-theme') ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'light') } catch { /* Use the default theme when storage is disabled. */ }
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  const syncScroll = useCallback(() => {
    const el = pane.current!
    const value = Math.max(0, Math.min(1, el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)))
    saved.current.set(thread.id, value)
    setProgress(value)
  }, [thread])

  const seek = useCallback((value: number) => {
    const el = pane.current!
    fraction.current = 0
    el.scrollTop = value * (el.scrollHeight - el.clientHeight)
    syncScroll()
  }, [syncScroll])

  useLayoutEffect(() => {
    const stage = rail.current!
    const el = pane.current!
    const measure = () => {
      setSize({ width: stage.clientWidth, height: stage.clientHeight })
      const extent = Math.max(1, el.scrollHeight - el.clientHeight)
      setMarks(Array.from(el.querySelectorAll('article'), (turn, i) => ({
        id: String(i), label: thread.turns[i][0], kind: 'Note',
        progress: i === 0 ? 0 : Math.min(1, turn.offsetTop / extent),
      })))
      seek(saved.current.get(thread.id) ?? 0)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    observer.observe(el.firstElementChild!)
    return () => observer.disconnect()
  }, [thread, seek])

  const scrollBy = useCallback((pixels: number) => {
    const el = pane.current!
    const requested = el.scrollTop + pixels + fraction.current
    const end = Math.min(el.scrollHeight - el.clientHeight, Math.max(0, requested))
    el.scrollTop = end
    fraction.current = end - el.scrollTop
    syncScroll()
    return requested - end
  }, [syncScroll])

  function select(id: string) {
    setThread(threads.find(item => item.id === id) ?? thread)
  }

  const current = marks.filter(mark => mark.progress <= progress + 0.001).length || 1
  return <main className="crown-lab hub" data-fullscreen="true" data-theme={light ? 'light' : 'dark'}>
    <header className="hub-bar">
      <strong><AudioLines aria-hidden="true" /> MindHub</strong>
      <span>Sample threads</span>
      <button className="button" ref={toggle} aria-label="Live tuning" aria-expanded={tuning} onClick={() => setTuning(!tuning)}><SlidersHorizontal size={17}/></button>
      <button className="button" aria-label={light ? 'Use dark mode' : 'Use light mode'} onClick={() => {
        setLight(!light)
        try { localStorage.setItem('mindhub-theme', light ? 'dark' : 'light') } catch { /* Keep the in-memory choice. */ }
      }}>{light ? <Moon size={17}/> : <Sun size={17}/>}</button>
    </header>
    <div ref={rail} className="stage-surface">
      <div ref={pane} className="portfolio-scroll" role="region" tabIndex={0} aria-label="Thread messages" onScroll={syncScroll}>
        <div className="conversation" key={thread.id}>
          <small>THREAD 0{threads.indexOf(thread)+1} / 06</small>
          <h1>{thread.title}</h1>
          {thread.turns.map(([label, question, answer]) => <article key={label}>
            <p className="question"><span className="sr-only">You</span>{question}</p>
            <h2><AudioLines size={19}/> Ani <span> / {label}</span></h2>
            <p>{answer}</p>
          </article>)}
        </div>
      </div>
      <AdaptiveCrown compactControls scrubLane items={topics} threadMarks={marks} selectedId={thread.id} settings={settings} {...size}
        context="discussion" progress={progress} fullScreen reducedMotion={reduced} onSelect={select}
        getItemProgress={id => saved.current.get(id) ?? 0} onScrollBy={scrollBy} onScrollTo={seek}
        onHeightChange={precisionHeight => setSettings(value => ({ ...value, precisionHeight }))}
        onZoom={dialZoom => setSettings(value => ({ ...value, dialZoom }))}/>
    </div>
    <footer className="hub-bar">
      <select aria-label="Thread" value={thread.id} onChange={e => select(e.target.value)}>
        {topics.map(topic => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
      </select>
      <span>{current} / {thread.turns.length}</span>
      <button className="button" aria-label="Previous exchange" disabled={progress === 0} onClick={() => seek(marks[progress > marks[current-1].progress + .01 ? current-1 : current-2]?.progress ?? 0)}><ArrowUp size={17}/></button>
      <button className="button" aria-label="Next exchange" disabled={progress === 1} onClick={() => seek(marks[current]?.progress ?? 1)}><ArrowDown size={17}/></button>
    </footer>
    <Tuning settings={settings} change={setSettings} hidden={!tuning} showCompactGestures dismiss={() => { setTuning(false); toggle.current?.focus() }}/>
  </main>
}
