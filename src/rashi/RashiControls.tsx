import { useEffect, useRef, useState } from 'react'
import { localizeDigits } from '../shared/digits.ts'
import type { Language } from '../shared/language.ts'
import { skyMessages } from '../sky/skyLanguage.ts'

export const hour = 3_600_000
export const day = 24 * hour
const rates = [60_000, hour, day, 7 * day]
type Mode = 'live' | 'playing' | 'paused'

export function useRashiPlayback(start: number, end: number, initial: number, initialRate: number) {
  const now = Date.now()
  const current = now >= start && now <= end
  const [mode, setMode] = useState<Mode>(current ? 'live' : 'paused')
  const [time, setTime] = useState(current ? now : initial)
  const [rate, setRate] = useState(initialRate)
  const playing = mode === 'playing'
  const panel = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(panel.current!)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    if (mode === 'live') {
      const update = () => {
        const instant = Date.now()
        setTime(Math.max(start, Math.min(end, instant)))
        if (instant < start || instant >= end) setMode('paused')
      }
      update()
      const timer = window.setInterval(update, 1000)
      return () => window.clearInterval(timer)
    }
    if (mode !== 'playing') return
    let last = performance.now()
    let request: number
    function tick(stamp: number) {
      const elapsed = stamp - last
      if (elapsed >= 1000 / 30) {
        // A suspended tab must not fast-forward through the rest of the timeline.
        setTime(value => Math.min(end, value + Math.round(Math.min(elapsed, 100) * rate / 1000)))
        last = stamp
      }
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [mode, rate, start, end, visible])

  useEffect(() => {
    if (playing && time === end) setMode('paused')
  }, [playing, time, end])

  function seek(value: number) {
    setMode('paused')
    setTime(Math.max(start, Math.min(value, end)))
  }

  function live() {
    setTime(Date.now())
    setMode('live')
  }

  function playFromStart() {
    setTime(start)
    setMode('playing')
  }

  return { mode, setMode, time, rate, setRate, playing, seek, start, end, current, panel, live, playFromStart }
}

interface Props {
  clock: ReturnType<typeof useRashiPlayback>
  language: Language
  locale: string
  second: string
  stamp: string
  rising: boolean
}

export function RashiControls({ clock, language, locale, second, stamp, rising }: Props) {
  const { time, start, end, rate, setRate, playing, seek, setMode, playFromStart } = clock
  const sky = skyMessages[language]
  const speed = (index: number) => `${localizeDigits(sky.rates[index], locale)} / ${second}`
  const step = rising ? 60_000 : hour
  return <>
    <input type="range" min={start} max={end} step="1" value={time} aria-label={sky.timeline} aria-valuetext={stamp}
      onChange={event => seek(event.target.valueAsNumber)}
      onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
        event.preventDefault()
        seek(time + (['ArrowLeft', 'ArrowDown'].includes(event.key) ? -step : step))
      }} />
    <div className="rashi-playback">
      <button type="button" title={sky.back} aria-label={sky.back} disabled={time === start} onClick={() => seek(time - rate)}>
        <svg viewBox="0 0 24 24"><path d="M5 5h2v14H5zM19 5 8 12l11 7z" /></svg>
      </button>
      <button type="button" className="rashi-play" title={playing ? sky.pause : sky.play} aria-label={playing ? sky.pause : sky.play}
        onClick={() => {
          if (time === end) playFromStart()
          else setMode(playing ? 'paused' : 'playing')
        }}>
        <svg viewBox="0 0 24 24"><path d={playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M6 3v18l15-9z'} /></svg>
      </button>
      <button type="button" title={sky.forward} aria-label={sky.forward} disabled={time === end} onClick={() => seek(time + rate)}>
        <svg viewBox="0 0 24 24"><path d="M19 5h-2v14h2zM5 5l11 7-11 7z" /></svg>
      </button>
      <select aria-label={sky.step} value={rate} onChange={event => setRate(Number(event.target.value))}>
        {(rising ? [0, 1] : [1, 2, 3]).map(index =>
          <option key={index} value={rates[index]}>{speed(index)}</option>)}
      </select>
    </div>
  </>
}
