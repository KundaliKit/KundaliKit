import { Temporal } from '@js-temporal/polyfill'
import type { ReactNode } from 'react'
import type { HoroscopeReport } from '../astro/horoscope.ts'
import type { DateFormat, TimeFormat } from '../settings/settings.ts'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import { birthPanchangaWords, formatGhatiTime } from '../shared/birthPanchangaLanguage.ts'
import { formatClockTime } from '../shared/clockTime.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { formatHorizonTimes } from '../shared/horizonTime.ts'
import { messages, terms, type Language } from '../shared/language.ts'

export function birthFacts(report: HoroscopeReport, language: Language, locale: string, dateFormat: DateFormat, timeFormat: TimeFormat): [string, ReactNode][] {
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

  function eventTime(event: Date, showDate = false) {
    const zoned = atBirthplace(event)
    const wall = zoned.toPlainDateTime()
    const earlier = wall.toZonedDateTime(birth.timeZone, { disambiguation: 'earlier' })
    const later = wall.toZonedDateTime(birth.timeZone, { disambiguation: 'later' })
    const time = clock(wall.toPlainTime())
    const offset = earlier.offset !== later.offset ? ` (${zoned.offset})` : ''
    return `${showDate || !date.equals(zoned.toPlainDate()) ? `${formatDateParts(zoned, dateFormat, locale)} · ` : ''}${time}${offset}`
  }

  function phaseTiming({ atSunrise, change }: typeof birthPhaseTiming.tithi, nameOf: (value: number) => string) {
    return <>
      <small>{labels.atGeometricSunrise} · {atSunrise === null ? labels.unavailable : nameOf(atSunrise)}</small>
      {change && <small>{change.instant <= birth.instant
        ? labels.phaseBegan(eventTime(change.instant))
        : labels.phaseBegins(nameOf(change.value), eventTime(change.instant))}</small>}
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
  const { year, month, kind } = details.lunarCalendar
  const monthName = kind === 'regular' ? labels.months[month] : `${labels[kind]} ${labels.months[month]}`
  const tithiName = (tithi: number) => {
    const name = words.tithis[tithi === 29 ? 15 : tithi % 15]
    return tithi % 15 === 14 ? name : `${name} · ${words.pakshas[Math.floor(tithi / 15)]}`
  }
  const karanaName = (karana: number) => words.karanas[karana]
  const days = dashaBalance.remainingDays
  const balance = days >= 1 ? new Intl.NumberFormat(locale, { style: 'unit', unit: 'day', maximumFractionDigits: 2 }).format(days)
    : new Intl.NumberFormat(locale, { style: 'unit', unit: 'hour', maximumSignificantDigits: 3 }).format(days * 24)

  return [
    [copy.panchangaDate, formatDateParts(date, dateFormat, locale)],
    [copy.panchangaTime, <>{clock(Temporal.PlainTime.from(input.time))}{details.janmaGhatis !== null && (
      <small>{formatGhatiTime(details.janmaGhatis, language, locale)}</small>
    )}</>],
    [copy.timeZone, <>UTC{birth.offset}{/^[A-Za-z]+\//.test(birth.timeZone) && <small>{birth.timeZone}</small>}</>],
    [copy.panchangaPlace, input.place ? <>{input.place}<small>{coordinates}</small></> : coordinates],
    [copy.sunrise, riseSetTimes(riseSet.sunrise)],
    [copy.sunset, riseSetTimes(riseSet.sunset)],
    [labels.yearMonth, `${labels.years[year]} · ${monthName}`],
    [labels.vedicWeekday, geometricSunrise && details.weekdayLord
      ? `${geometricSunrise.toPlainDate().toLocaleString(locale, { weekday: 'long' })} · ${words.planets[details.weekdayLord]}`
      : labels.unavailable],
    [atBirth(copy.tithi), <>{phase(tithiName(panchanga.tithi), details.tithi, labels.nityas[details.tithi.nitya])}
      {phaseTiming(birthPhaseTiming.tithi, tithiName)}</>],
    [atBirth(copy.nakshatra), phase(words.nakshatras[panchanga.nakshatra], details.nakshatra, `${copy.pada} ${integer.format(panchanga.pada)}`)],
    [atBirth(copy.yoga), phase(words.yogas[panchanga.yoga], details.yoga)],
    [atBirth(copy.karana), <>{phase(karanaName(panchanga.karana), details.karana)}
      {phaseTiming(birthPhaseTiming.karana, karanaName)}</>],
    [labels.hora, hora(details.hora)],
    [labels.mahakalaHora, hora(details.mahakalaHora)],
    [labels.kaala, <>{details.kaala ? words.planets[details.kaala] : labels.unavailable}
      <small>{labels.mahakala} · {words.planets[details.mahakalaKaala]}</small></>],
    [labels.geometricSunrise, geometricSunrise ? <>
      {clock(geometricSunrise.toPlainTime())}
      {!date.equals(geometricSunrise.toPlainDate()) && <small>{formatDateParts(geometricSunrise, dateFormat, locale)}</small>}
    </> : labels.unavailable],
    [copy.method, <>{dms(report.ayanamsa, 2)}<small>{ayanamsaLabel(copy, input.method)}</small></>],
    [copy.moonSign, words.signs[panchanga.sign]],
    [labels.dashaBalance, <>{words.planets[dashaBalance.lord]} · {balance}
      <small>{labels.dashaEnds(eventTime(dashaBalance.end, true))} · {precision(2).format(dashaBalance.yearDays)} {copy.dashaDaysPerYear}</small>
    </>],
  ]
}
