import { Temporal } from '@js-temporal/polyfill'
import { Fragment, type ReactNode } from 'react'
import { civilWeekdayLord } from '../astro/birth-panchanga.ts'
import type { HoroscopeReport } from '../astro/horoscope.ts'
import { ayanaOf, rituOf } from '../astro/panchanga-moment.ts'
import type { DateFormat, TimeFormat } from '../settings/settings.ts'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import { birthPanchangaWords, formatGhatiTime, ghatiParts, lunarMonthName } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { dailyPanchangaWords } from '../shared/dailyPanchangaSummary.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { localizeDigits } from '../shared/digits.ts'
import { formatHorizonTimes } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'

export function birthFacts(report: HoroscopeReport, language: Language, locale: string, dateFormat: DateFormat, timeFormat: TimeFormat): [string, ReactNode][][] {
  const { birth, birthPanchanga: details, input, panchanga, riseSet } = report
  const copy = messages[language]
  const words = terms[language]
  const labels = birthPanchangaWords[language]
  const date = Temporal.PlainDate.from(input.date)
  const integer = new Intl.NumberFormat(locale, { useGrouping: false })
  const precision = (places: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: places, maximumFractionDigits: places })
  const percent = new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 })

  function dms(angle: number, digits = 0) {
    const scale = 10 ** digits
    const seconds = Math.round(Math.abs(angle) * 3600 * scale)
    const degrees = Math.floor(seconds / (3600 * scale))
    const minutes = Math.floor(seconds / (60 * scale)) % 60
    return `${angle < 0 ? '−' : ''}${integer.format(degrees)}° ${integer.format(minutes)}′ ${precision(digits).format(seconds % (60 * scale) / scale)}″`
  }

  const clock = (time: Temporal.PlainTime) => formatClockTime(time, locale, timeFormat, 'medium')
  const atBirthplace = (event: Date) => Temporal.Instant.fromEpochMilliseconds(event.getTime()).toZonedDateTimeISO(birth.timeZone)
  const riseSetTimes = (events: Date[]) => formatHorizonTimes(events, birth.timeZone, locale, timeFormat, copy.noRiseSet)
  const geometricSunrise = details.sunrise && atBirthplace(details.sunrise)
  const { birthPhaseTiming, dashaBalance } = report

  // A wall time that occurs twice when clocks go back carries its UTC offset.
  function wallTime(zoned: Temporal.ZonedDateTime) {
    const wall = zoned.toPlainDateTime()
    const earlier = wall.toZonedDateTime(birth.timeZone, { disambiguation: 'earlier' })
    const later = wall.toZonedDateTime(birth.timeZone, { disambiguation: 'later' })
    const time = clock(wall.toPlainTime())
    const offset = earlier.offset !== later.offset ? ` (${localizeDigits(zoned.offset, locale)})` : ''
    return `${time}${offset}`
  }

  function eventTime(event: Date, showDate = false) {
    const zoned = atBirthplace(event)
    return `${showDate || !date.equals(zoned.toPlainDate()) ? `${formatDateParts(zoned, dateFormat, locale)} · ` : ''}${wallTime(zoned)}`
  }

  // Ghati-vighati between two instants, such as from the sunrise that starts the Vedic day, truncated like the Ghati calculator.
  const ghatis = (from: Date, to: Date) => ghatiParts(to.getTime() - from.getTime(), locale)
  // Only events of the birth's own Vedic day, from its sunrise to the next.
  const afterSunrise = (event: Date) => details.sunrise && details.nextSunrise && event >= details.sunrise && event < details.nextSunrise
    ? ` · ${labels.ghatiShort(...ghatis(details.sunrise, event))}` : ''
  // The word joiner keeps a ghati-vighati pair on one line.
  const ghatiPair = (from: Date, to: Date) => ghatis(from, to).join('-\u2060')

  function ghatiWindows(windows: typeof report.birthSiderealTiming.vishaGhati) {
    if (windows.length === 0) return details.sunrise && details.nextSunrise ? labels.noWindow : labels.unavailable
    return windows.map(({ nakshatra, start, end }) => {
      const sameDay = atBirthplace(start).toPlainDate().equals(atBirthplace(end).toPlainDate())
      const until = sameDay ? wallTime(atBirthplace(end)) : eventTime(end, true)
      const ghati = details.sunrise && start >= details.sunrise ? labels.ghatiShort(...ghatis(details.sunrise, start)) : null
      return <Fragment key={start.getTime()}>
        {ghati && `${ghati} · `}{words.nakshatras[nakshatra]}
        <small>{eventTime(start)} – {until}</small>
        {start <= birth.instant && birth.instant < end && <small><strong>{labels.bornInWindow}</strong></small>}
      </Fragment>
    })
  }

  function phaseTiming({ atSunrise, changes }: typeof birthPhaseTiming.tithi, nameOf: (value: number) => string) {
    return <>
      <small>{labels.atGeometricSunrise} · {atSunrise === null ? labels.unavailable : nameOf(atSunrise)}</small>
      {changes.map((change) => <small key={change.instant.getTime()}>{change.instant <= birth.instant
        ? labels.phaseBegan(nameOf(change.value), eventTime(change.instant))
        : labels.phaseBegins(nameOf(change.value), eventTime(change.instant))}{afterSunrise(change.instant)}</small>)}
    </>
  }

  const phase = (name: string, value: typeof details.nakshatra, extra?: string) => <>
    {name} · {words.planets[value.lord]}{extra && ` · ${extra}`}
    <small>{percent.format(value.remaining)} {labels.remaining}</small>
  </>
  const atBirth = (label: string) => `${label} · ${labels.atBirth}`
  const hora = (value: typeof details.hora) => value === null ? labels.unavailable : <>
    {words.planets[value.lord]}<small>{labels.horaSign} · {words.signs[value.sign]}</small>
  </>
  const { directions } = labels
  const coordinates = `${dms(Math.abs(birth.latitude))} ${directions[birth.latitude < 0 ? 1 : 0]} · ${dms(Math.abs(birth.longitude))} ${directions[birth.longitude < 0 ? 3 : 2]}`
  const { year, kaliYear, shakaYear } = details.lunarCalendar
  const monthName = lunarMonthName(details.lunarCalendar, language)
  const tithiName = (tithi: number) => {
    const name = words.tithis[tithi === 29 ? 15 : tithi % 15]
    return tithi % 15 === 14 ? name : `${name} · ${words.pakshas[Math.floor(tithi / 15)]}`
  }
  const karanaName = (karana: number) => words.karanas[karana]
  const { birthSiderealTiming } = report
  const { start, end } = birthSiderealTiming.nakshatraSpan
  const nakshatraSpan = labels.nakshatraSpan(ghatiPair(start, end), ghatiPair(birth.instant, end))
  const remaining = atBirthplace(birth.instant).toPlainDateTime()
    .until(atBirthplace(dashaBalance.end).toPlainDateTime(), { largestUnit: 'year' })
  const parts = ([['year', remaining.years], ['month', remaining.months], ['day', remaining.days]] as const)
    .filter(([, value]) => value > 0)
    .map(([unit, value]) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value))
  const balance = parts.join(' ')
    || new Intl.NumberFormat(locale, { style: 'unit', unit: 'hour', maximumSignificantDigits: 3 }).format(dashaBalance.remainingDays * 24)
  const daily = dailyPanchangaWords[language]
  const eras = daily.labels
  const sun = report.positions.find(({ id }) => id === 'sun')!
  const vedicWeekday = geometricSunrise && details.weekdayLord && details.vedicWeekday !== date.dayOfWeek % 7
    ? `${labels.vedicWeekday}: ${geometricSunrise.toPlainDate().toLocaleString(locale, { weekday: 'long' })} · ${words.planets[details.weekdayLord]}`
    : null

  const together = (...names: string[]) => names.join(' · ')
  // The weekday lord runs from sunrise, so before dawn it belongs to the Vedic weekday alone.
  const civilWeekday = date.toLocaleString(locale, { weekday: 'long' })
  const weekday = vedicWeekday ? civilWeekday : together(civilWeekday, words.planets[civilWeekdayLord(date.dayOfWeek)])

  // Related facts share a card, which keeps the overview and the first printed page short.
  return [
    [
      [together(copy.panchangaDate, copy.panchangaTime, labels.weekday), <>
        {formatDateParts(date, dateFormat, locale)} · {clock(Temporal.PlainTime.from(input.time))}
        <small>{weekday}</small>
        {vedicWeekday && <small>{vedicWeekday}</small>}
      </>],
      [copy.panchangaPlace, <>
        {input.place || coordinates}
        {input.place && <small>{coordinates}</small>}
        <small>{localizeDigits(`UTC${birth.offset}`, locale)}{/^[A-Za-z]+\//.test(birth.timeZone) && ` · ${birth.timeZone}`}</small>
      </>],
      [labels.yearMonth, `${labels.years[year]} · ${monthName}`],
      [together(eras.shaka, eras.kali), together(integer.format(shakaYear), integer.format(kaliYear))],
      [together(eras.ayana, eras.ritu), together(daily.ayanas[ayanaOf(sun.longitude)], daily.ritus[rituOf(details.lunarCalendar.month)])],
    ],
    [
      [together(copy.sunrise, copy.sunset), <>{riseSetTimes(riseSet.sunrise)} · {riseSetTimes(riseSet.sunset)}</>],
      [labels.geometricSunrise, geometricSunrise ? <>
        {clock(geometricSunrise.toPlainTime())}
        {!date.equals(geometricSunrise.toPlainDate()) && <small>{formatDateParts(geometricSunrise, dateFormat, locale)}</small>}
      </> : labels.unavailable],
      [atBirth(labels.ghatiVighati), details.janmaGhatis === null
        ? labels.unavailable : formatGhatiTime(details.janmaGhatis, language, locale)],
      [atBirth(copy.tithi), <>{phase(tithiName(panchanga.tithi), details.tithi, labels.nityas[details.tithi.nitya])}
        {phaseTiming(birthPhaseTiming.tithi, tithiName)}</>],
    ],
    [
      [atBirth(copy.nakshatra), <>{phase(words.nakshatras[panchanga.nakshatra], details.nakshatra, `${copy.pada} ${integer.format(panchanga.pada)}`)}
        <small>{nakshatraSpan}</small>
        {phaseTiming(birthSiderealTiming.nakshatra, value => words.nakshatras[value])}</>],
      [atBirth(copy.yoga), <>{phase(words.yogas[panchanga.yoga], details.yoga)}
        {phaseTiming(birthSiderealTiming.yoga, value => words.yogas[value])}</>],
      [atBirth(copy.karana), <>{phase(karanaName(panchanga.karana), details.karana)}
        {phaseTiming(birthPhaseTiming.karana, karanaName)}</>],
      [copy.moonSign, words.signs[panchanga.sign]],
      [labels.sunNakshatra, `${words.nakshatras[sun.nakshatra]} · ${copy.pada} ${integer.format(sun.pada)}`],
    ],
    [
      [labels.hora, hora(details.hora)],
      [labels.mahakalaHora, hora(details.mahakalaHora)],
      [labels.kaala, <>{details.kaala ? words.planets[details.kaala] : labels.unavailable}
        <small>{labels.mahakala} · {words.planets[details.mahakalaKaala]}</small></>],
      [labels.dashaBalance, <>{words.planets[dashaBalance.lord]} · {balance}
        <small>{labels.dashaEnds(eventTime(dashaBalance.end, true))} · {precision(2).format(dashaBalance.yearDays)} {copy.dashaDaysPerYear}</small>
      </>],
      [labels.vishaStarts, ghatiWindows(report.birthSiderealTiming.vishaGhati)],
      [labels.amritaStarts, ghatiWindows(report.birthSiderealTiming.amritaGhati)],
      [copy.method, <>{dms(report.ayanamsa, 2)}<small>{ayanamsaLabel(copy, input.method)}</small></>],
    ],
  ]
}
