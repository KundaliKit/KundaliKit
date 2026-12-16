import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { BirthInputError } from '../astro/birth.ts'
import ClockFields from '../calculator/ClockFields.tsx'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import { clockHourFields, clockInputTime, formatClockTime, type ClockDraft } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import type { DateFormat, TimeFormat } from '../settings/settings.ts'
import { chartPositions, type ReportData } from '../astro/horoscope.ts'
import {
  initialCamera, localSky, localTime, orbitPaths, parseLocalTime, solarPositions, timeBounds,
  type Camera, type SkyPoint, type SkyView,
} from '../astro/sky.ts'
import { messages, terms, type Language } from '../shared/language.ts'
import { colors, loadPlanets } from './planetArt.ts'
import { drawScene, type Scene, type Target } from './skyDrawing.ts'
import { skyMessages } from './skyLanguage.ts'
import './sky.css'

interface ExplorerProps {
  report: ReportData
  language: Language
  locale: string
  dateFormat: DateFormat
  timeFormat: TimeFormat
}

const steps = [60, 3600, 86400, 7 * 86400, 30 * 86400, 365 * 86400]
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const playbackIcons = {
  back: 'M6 5v14 M19 5 9 12l10 7Z',
  reverse: 'M18 4 5 12l13 8Z',
  pause: 'M7 5h3v14H7z M14 5h3v14h-3z',
  play: 'M6 4 19 12 6 20Z',
  forward: 'M18 5v14 M5 5l10 7-10 7Z',
}

function SkyCanvas({ scene, selected, language, onSelect, onCamera }: {
  scene: Scene; selected: SkyPoint; language: Language; onSelect: (id: SkyPoint) => void; onCamera: (camera: Camera) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const hits = useRef<Target[]>([])
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; camera?: Camera } | null>(null)
  const [revision, refresh] = useState(0)
  const copy = skyMessages[language]

  useEffect(() => {
    let active = true
    const invalidate = () => { if (active) refresh(value => value + 1) }
    const observer = new ResizeObserver(invalidate)
    observer.observe(ref.current!)
    void loadPlanets().then(invalidate)
    void document.fonts.ready.then(invalidate)
    return () => { active = false; observer.disconnect() }
  }, [language])

  useLayoutEffect(() => {
    const canvas = ref.current!
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const dpr = Math.min(2, window.devicePixelRatio)
    if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr)
    if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    hits.current = drawScene(ctx, width, height, scene, selected, terms[language], copy.earth)
  }, [scene, selected, language, copy, revision])

  function hit(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width / 2
    const y = event.clientY - rect.top - rect.height / 2
    return hits.current.filter(t => Math.abs(x - t.x) <= t.width / 2 && Math.abs(y - t.y) <= t.height / 2)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
  }
  return <canvas ref={ref} role="img" aria-label={copy[scene.kind]} data-view={scene.kind}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false,
        camera: scene.kind === 'system' ? scene.camera : undefined }
    }}
    onPointerMove={event => {
      const start = drag.current
      if (!start) {
        event.currentTarget.style.cursor = hit(event) ? 'pointer' : ''
        return
      }
      if (start.id !== event.pointerId) return
      const dx = event.clientX - start.x
      const dy = event.clientY - start.y
      if (Math.hypot(dx, dy) > 4) start.moved = true
      if (start.camera && start.moved) {
        onCamera({ ...start.camera, yaw: start.camera.yaw + dx / 110, tilt: clamp(start.camera.tilt + dy / 130, 0, Math.PI) })
      }
    }}
    onPointerUp={event => {
      if (drag.current?.id !== event.pointerId) return
      const target = hit(event)
      if (!drag.current.moved && target) onSelect(target.id)
      drag.current = null
    }}
    onLostPointerCapture={() => { drag.current = null }}
    onKeyDown={event => {
      if (scene.kind !== 'system') return
      const { camera } = scene
      const directions: Record<string, number[]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      const change = directions[event.key]
      if (!change) return
      event.preventDefault()
      onCamera({ ...camera, yaw: camera.yaw + change[0] * 0.15, tilt: clamp(camera.tilt + change[1] * 0.15, 0, Math.PI) })
    }} tabIndex={scene.kind === 'system' ? 0 : undefined} />
}

function useTimeline(birth: ReportData['birth']) {
  const start = birth.instant.getTime()
  const bounds = useMemo(() => timeBounds(birth.timeZone), [birth.timeZone])
  const [clock, setClock] = useState({ epoch: start, origin: start, direction: 0 })
  const [rate, setRate] = useState(2)
  const step = steps[rate] * 1000
  const span = step * 30

  function move(epoch: number, recenter = false) {
    const next = clamp(epoch, bounds.min, bounds.max)
    setClock(previous => ({
      epoch: next, direction: 0,
      origin: recenter || Math.abs(previous.origin - next) > span ? next : previous.origin,
    }))
  }
  function play(direction: number) {
    setClock(previous => ({ ...previous, direction }))
  }
  useEffect(() => {
    if (!clock.direction) return
    let last = performance.now()
    let remainder = 0
    const timer = window.setInterval(() => {
      const now = performance.now()
      const elapsed = (now - last) * step / 1000 + remainder
      const advance = Math.floor(elapsed / 1000) * 1000
      remainder = elapsed - advance
      last = now
      setClock(previous => {
        const epoch = clamp(previous.epoch + advance * previous.direction, bounds.min, bounds.max)
        const origin = Math.abs(epoch - previous.origin) > span ? epoch : previous.origin
        const direction = epoch === bounds.min || epoch === bounds.max ? 0 : previous.direction
        return { epoch, origin, direction }
      })
    }, 50)
    const pause = () => play(0)
    document.addEventListener('visibilitychange', pause)
    window.addEventListener('hashchange', pause)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', pause)
      window.removeEventListener('hashchange', pause)
    }
  }, [clock.direction, bounds, step, span])
  function changeRate(index: number) {
    setRate(index)
    setClock(previous => ({ ...previous, origin: previous.epoch }))
  }
  return { ...clock, rate, step, bounds, span, move, play, changeRate }
}

function Timeline({ report, language, locale, dateFormat, timeFormat, timeline }: ExplorerProps & { timeline: ReturnType<typeof useTimeline> }) {
  const copy = skyMessages[language]
  const labels = messages[language]
  const { birth } = report
  const { epoch, origin, direction, bounds, move, play, rate, changeRate, step, span } = timeline
  const [draft, setDraft] = useState<{ date: string; clock: ClockDraft } | null>(null)
  const [invalid, setInvalid] = useState<'time' | 'date' | ''>('')
  const moment = localTime(epoch, birth.timeZone)
  const min = Math.max(origin - span, bounds.min)
  const max = Math.min(origin + span, bounds.max)
  const digits = (value: string) => {
    const characters = locale.endsWith('knda') ? '೦೧೨೩೪೫೬೭೮೯' : locale.endsWith('deva') ? '०१२३४५६७८९' : ''
    return characters ? value.replace(/\d/g, n => characters[Number(n)]) : value
  }
  const dateLabel = (time: number) => {
    const local = localTime(time, birth.timeZone)
    return formatDateParts(local, dateFormat, locale) + (step < 86400000 ? ` ${formatClockTime(local.toPlainTime(), locale, timeFormat)}` : '')
  }
  const formatted = `${formatDateParts(moment, dateFormat, locale)} ${formatClockTime(moment.toPlainTime(), locale, timeFormat, 'medium')}`
  function control(icon: keyof typeof playbackIcons, action: () => void, disabled = false) {
    return <button type="button" disabled={disabled} className={'sky-' + icon} aria-label={copy[icon]} title={copy[icon]} onClick={action}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={playbackIcons[icon]} fill="currentColor"
        stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>
    </button>
  }
  return <div className="sky-timeline">
    {draft !== null ? <form className="sky-jump" aria-label={copy.jump} onSubmit={event => {
      event.preventDefault()
      try {
        const time = clockInputTime(draft.clock, timeFormat)
        move(parseLocalTime(`${draft.date}T${time}`, birth.timeZone), true)
        setDraft(null)
      } catch (error) { setInvalid(error instanceof BirthInputError ? 'time' : 'date') }
    }}>
      <input aria-label={labels.panchangaDate} type="date" required autoFocus value={draft.date} aria-invalid={invalid === 'date' || undefined}
        onChange={event => { setDraft({ ...draft, date: event.target.value }); setInvalid('') }} />
      <ClockFields idPrefix="sky-" value={draft.clock} format={timeFormat} copy={labels} invalid={invalid === 'time'}
        onChange={clock => { setDraft({ ...draft, clock }); setInvalid('') }} />
      <button type="submit">{copy.go}</button>
      <button type="button" onClick={() => setDraft(null)}>{copy.cancel}</button>
      {invalid && <p role="alert">{digits(invalid === 'date' ? copy.dateError : timeFormat === '12h' ? labels.clock12Error : labels.error.time)}</p>}
    </form> : <div className="sky-clock">
      <button type="button" className="sky-current" title={copy.jump} aria-label={copy.jump + ' · ' + formatted} onClick={() => {
        play(0)
        setInvalid('')
        setDraft({ date: moment.toPlainDate().toString(), clock: {
          ...clockHourFields(moment.hour, timeFormat),
          minute: String(moment.minute).padStart(2, '0'), second: String(moment.second).padStart(2, '0'),
        } })
      }}>{formatted} <span aria-hidden="true">▾</span></button>
      <small>{birth.timeZone} · UTC{digits(moment.offset)}</small>
      <div className="sky-group">
        <button type="button" onClick={() => move(birth.instant.getTime(), true)}>{copy.birth}</button>
        <button type="button" onClick={() => move(Math.floor(Date.now() / 1000) * 1000, true)}>{copy.now}</button>
      </div>
    </div>}
    {draft === null && <>
      <div className="sky-track">
        <input type="range" aria-label={copy.timeline} aria-valuetext={formatted} min={min} max={max} step={1000}
          value={epoch} onChange={event => move(Number(event.target.value))}
          onKeyDown={event => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault()
              move(epoch + (event.key === 'ArrowRight' ? step : -step))
            }
          }} />
        <div><span>{dateLabel(min)}</span><span>{dateLabel(max)}</span></div>
      </div>
      <div className="sky-transport">
        <div className="sky-group">
          {control('back', () => move(epoch - step), epoch === bounds.min)}
          {control('reverse', () => play(-1), epoch === bounds.min)}
          {control('pause', () => play(0), !direction)}
          {control('play', () => play(1), epoch === bounds.max)}
          {control('forward', () => move(epoch + step), epoch === bounds.max)}
        </div>
        <select aria-label={copy.step} title={copy.step} value={rate} onChange={event => changeRate(Number(event.target.value))}>
          {copy.rates.map((label, index) => <option key={index} value={index}>{digits(label)} {copy.perSecond}</option>)}
        </select>
      </div>
    </>}
  </div>
}

export default function SkyExplorer({ report, language, locale, dateFormat, timeFormat }: ExplorerProps) {
  const [view, setView] = useState<SkyView>('system')
  const [selected, setSelected] = useState<SkyPoint>('jupiter')
  const [camera, setCamera] = useState(initialCamera)
  const [trueScale, setTrueScale] = useState(false)
  const [follow, setFollow] = useState(false)
  const [compare, setCompare] = useState(true)
  const [lines, setLines] = useState(true)
  const frame = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const timeline = useTimeline(report.birth)
  const { epoch } = timeline
  const copy = skyMessages[language]
  const labels = messages[language]
  const words = terms[language]
  const names = { ...words.planets, earth: copy.earth }
  const instant = useMemo(() => new Date(epoch), [epoch])
  const natalPositions = useMemo(() => report.mode === 'horoscope' ? report.positions : chartPositions(report.birth.instant, report.birth, report.input.method).positions, [report])
  const positions = useMemo(() => epoch === report.birth.instant.getTime() ? natalPositions :
    chartPositions(instant, report.birth, report.input.method).positions, [report, instant, epoch, natalPositions])
  const year = instant.getUTCFullYear()
  const paths = useMemo(() => orbitPaths(new Date(Date.UTC(year, 6, 1))), [year])
  const planets = useMemo(() => solarPositions(instant), [instant])
  const scene: Scene = view === 'system' ? { kind: view, paths, planets, camera, follow, trueScale }
    : view === 'sky' ? { kind: view, sky: localSky(instant, report.birth), lines, directions: copy.directions }
      : { kind: view, positions, birth: natalPositions, compare }
  const options: SkyPoint[] = scene.kind === 'system' ? ['sun', ...planets.map(p => p.id)]
    : scene.kind === 'sky' ? scene.sky.planets.map(p => p.id) : positions.map(p => p.id)
  const current = positions.find(p => p.id === selected)
  const natal = natalPositions.find(p => p.id === selected)
  const solar = planets.find(p => p.id === selected)
  const local = scene.kind === 'sky' && scene.sky.planets.find(p => p.id === selected)
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const angle = (degrees: number) => numbers.format(degrees) + '°'
  const sign = (p: (typeof natalPositions)[number]) => words.signs[p.sign] + ' ' + angle(Math.min(29.99, p.longitude % 30))
  const zoom = (factor: number) => setCamera({ ...camera, zoom: clamp(camera.zoom * factor, 0.5, 12) })
  function switchView(next: SkyView) {
    if (next !== 'system' && selected === 'earth') setSelected('sun')
    if (next !== 'zodiac' && ['rahu', 'ketu', 'ascendant'].includes(selected)) setSelected('moon')
    setView(next)
  }
  const fullscreenLabel = fullscreen ? copy.collapse : copy.expand
  return <div className="sky-frame" ref={frame}>
    <div className="sky-toolbar">
      <div className="sky-group">
        {(['system', 'zodiac', 'sky'] as const).map(mode => <button type="button" key={mode} aria-pressed={mode === view}
          onClick={() => switchView(mode)}>{copy[mode]}</button>)}
      </div>
      <span>{ayanamsaLabel(labels, report.input.method)}</span>
      {document.fullscreenEnabled && <button type="button" className="sky-expand" title={fullscreenLabel} aria-label={fullscreenLabel}
        onClick={() => fullscreen ? document.exitFullscreen() : frame.current?.requestFullscreen()}>
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <path d={fullscreen ? 'M3 8h5V3 M16 3v5h5 M3 16h5v5 M16 21v-5h5' : 'M3 9V3h6 M15 3h6v6 M3 15v6h6 M15 21h6v-6'} />
        </svg>
      </button>}
    </div>
    <div className="sky-scene">
      <SkyCanvas scene={scene} selected={selected} onCamera={setCamera} onSelect={setSelected} language={language} />
      {view === 'system' && <div className="sky-zoom">
        <button type="button" aria-label={copy.zoomIn} title={copy.zoomIn} onClick={() => zoom(1.35)} disabled={camera.zoom >= 12}>+</button>
        <button type="button" aria-label={copy.zoomOut} title={copy.zoomOut} onClick={() => zoom(1 / 1.35)} disabled={camera.zoom <= 0.5}>−</button>
        <button type="button" aria-label={copy.reset} title={copy.reset} onClick={() => { setCamera(initialCamera); setFollow(false) }}>↺</button>
      </div>}
    </div>
    <div className="sky-options" role="group" aria-label={copy.scale}>
      {view === 'system' && <>
        <button type="button" aria-pressed={trueScale} onClick={() => setTrueScale(!trueScale)}>{copy.trueScale}</button>
        <button type="button" aria-pressed={follow} onClick={() => setFollow(!follow)}>{copy.follow} {names[selected]}</button>
      </>}
      {view === 'zodiac' && <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)}>{copy.compare}</button>}
      {view === 'sky' && <button type="button" aria-pressed={lines} onClick={() => setLines(!lines)}>{copy.lines}</button>}
      {view === 'system' && solar && <span>{copy.distance} · {numbers.format(solar.distance)} {copy.au}</span>}
      {local && <span>{local.altitude >= 0 ? copy.above : copy.below} · {copy.altitude} {angle(local.altitude)} · {copy.azimuth} {angle(local.azimuth)}</span>}
    </div>
    <Timeline key={timeFormat} report={report} language={language} locale={locale} dateFormat={dateFormat} timeFormat={timeFormat} timeline={timeline} />
    <div className="sky-readout">
      <div>
        <select aria-label={copy.details} value={selected} style={{ color: colors[selected] }} onChange={event => setSelected(event.target.value as SkyPoint)}>
          {options.map(id => <option key={id} value={id}>{names[id]}</option>)}
        </select>
        {current && <small>{selected === 'ascendant' ? copy.rising : selected === 'rahu' || selected === 'ketu' ? copy.node :
          current.retrograde ? labels.retrograde : labels.direct} · {angle(current.longitude)}</small>}
      </div>
      {current && natal ? <>
        <div><small>{copy.viewpoint}</small><strong>{sign(current)}</strong>
          <span>{labels.house} {numbers.format(current.house)} · {words.bhavas[current.house - 1]}</span></div>
        <div><small>{labels.nakshatra}</small><strong>{words.nakshatras[current.nakshatra]}</strong>
          <span>{labels.pada} {numbers.format(current.pada)}</span></div>
        <div><small>{copy.atBirth}</small><strong>{sign(natal)}</strong>
          <span>{labels.house} {numbers.format(natal.house)} · {words.nakshatras[natal.nakshatra]}</span></div>
      </> : <p>{copy.earthHint}</p>}
    </div>
    <p className="sky-guide">{view === 'system' ? copy.rotate + ' ' + (trueScale ? copy.distances : copy.orbits)
      : view === 'sky' ? copy.skyHint : copy.zodiacHint + (compare && epoch !== report.birth.instant.getTime() ? ' ' + copy.birthRay : '')}</p>
  </div>
}
