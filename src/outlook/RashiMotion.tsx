import { Temporal } from '@js-temporal/polyfill'
import { useMemo, useState, type ReactNode } from 'react'
import type { ChartPlacement, ChartPoint, HoroscopeReport } from '../astro/horoscope.ts'
import { transitFrame, type OutlookMonth } from '../astro/outlook.ts'
import { chartDegreeWithinSign } from '../report/northChart.ts'
import type { TimeFormat } from '../settings/settings.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { localizeDigits } from '../shared/digits.ts'
import { messages, type Language } from '../shared/language.ts'
import { skyMessages } from '../sky/skyLanguage.ts'
import type { Words } from './format.ts'
import type { PlanetId } from '../astro/ephemeris.ts'
import RashiWheel from '../rashi/RashiWheel.tsx'
import { day, hour, RashiControls, useRashiPlayback } from '../rashi/RashiControls.tsx'
import '../rashi/rashiMotion.css'

interface Props {
  month: OutlookMonth
  report: HoroscopeReport
  words: Words
  language: Language
  locale: string
  timeFormat: TimeFormat
  renderChart: (title: string, placements: ChartPlacement[], highlight?: ChartPoint) => ReactNode
}

export default function RashiMotion({ month, report, words, language, locale, timeFormat, renderChart }: Props) {
  const { copy, number } = words
  const sky = skyMessages[language]
  const labels = messages[language]
  const { timeZone } = report.birth
  const start = month.start.getTime()
  const end = month.end.getTime() - 1
  const clock = useRashiPlayback(start, end, month.asOf.getTime(), day)
  const { time, mode, panel, current, setRate } = clock
  const [selected, setSelected] = useState<PlanetId>('moon')
  const [rising, setRising] = useState(false)
  const frame = useMemo(() => transitFrame(report, new Date(time)), [report, time])
  const focus = frame.planets.find(planet => planet.id === selected)!
  const lagna = rising ? frame.rising.sign : frame.birthLagna
  const house = rising ? focus.houseFromRising : focus.houseFromLagna
  const zoned = Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(timeZone)
  const stamp = `${words.date(frame.instant)} · ${formatClockTime(zoned.toPlainTime(), locale, timeFormat, 'medium')}`
  const offset = `UTC${localizeDigits(zoned.offset, locale)}`
  const degrees = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const chart = [
    { id: 'ascendant' as const, cell: lagna },
    ...frame.planets.map(({ id, sign }) => ({ id, cell: sign })),
  ]

  return <>
    <div className="rashi-motion" ref={panel}>
      <RashiWheel planets={frame.planets} base={lagna} origin={rising ? frame.rising.longitude : lagna * 30 + 15}
        selected={selected} onSelect={setSelected} words={words.words} number={number} label={copy.motion} />
      <div className="rashi-panel">
        <div className="rashi-clock">
          <div><strong>{stamp}</strong><small>{timeZone} · {offset}</small></div>
          {current && <button type="button" aria-pressed={mode === 'live'} onClick={clock.live}>{mode === 'live' ? copy.live : sky.now}</button>}
        </div>
        <RashiControls clock={clock} language={language} locale={locale} second={copy.second} stamp={`${stamp} ${offset}`} rising={rising} />
        <div className="segments" role="group" aria-label={sky.viewpoint}>
          {[false, true].map(value => <button type="button" key={String(value)} aria-pressed={rising === value} onClick={() => {
            setRising(value)
            setRate(value ? hour : day)
          }}>{value ? copy.risingLagna : copy.birthLagna}</button>)}
        </div>
        <div className="rashi-detail">
          <select aria-label={sky.details} value={selected} onChange={event => setSelected(event.target.value as PlanetId)}>
            {frame.planets.map(({ id }) => <option key={id} value={id}>{words.words.planets[id]}</option>)}
          </select>
          <strong>{words.words.signs[focus.sign]} · {degrees.format(chartDegreeWithinSign(focus.longitude))}°</strong>
        </div>
        <p>{labels.house} {number(house)} · {copy.fromMoon(focus.houseFromMoon, number)} · {focus.retrograde ? labels.retrograde : labels.direct}</p>
        <div className="rashi-chart" role="group" aria-label={`${copy.chart} · ${stamp}`}>{renderChart('', chart, selected)}</div>
      </div>
    </div>
    <p className="hint">{rising ? copy.risingHint : copy.birthHint} {copy.motionHint}</p>
  </>
}
