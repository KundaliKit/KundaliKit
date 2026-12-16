import { Temporal } from '@js-temporal/polyfill'
import type { ReactNode } from 'react'
import type { HoroscopeReport } from '../astro/horoscope.ts'
import type { DateFormat } from '../settings/settings.ts'
import { ayanamsaLabel } from '../shared/ayanamsaLabels.ts'
import { birthPanchangaWords } from '../shared/birthPanchangaLanguage.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { messages, terms, type Language } from '../shared/language.ts'

export function birthFacts(report: HoroscopeReport, language: Language, locale: string, dateFormat: DateFormat): [string, ReactNode][] {
  const { birth, birthPanchanga: details, input, panchanga } = report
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

  const clock = (time: Temporal.PlainTime) => time.toLocaleString(locale, { timeStyle: 'medium', hourCycle: 'h23' })
  const atBirthplace = (event: Date) => Temporal.Instant.fromEpochMilliseconds(event.getTime()).toZonedDateTimeISO(birth.timeZone)
  const eventTime = (event: Date | null) => {
    if (!event) return labels.unavailable
    const exact = atBirthplace(event)
    const local = exact.toInstant().round('second').toZonedDateTimeISO(birth.timeZone)
    const time = local.toPlainDate().equals(exact.toPlainDate()) && local.offset === exact.offset ? local : exact
    return `${clock(time.toPlainTime())}${date.equals(time.toPlainDate()) ? '' : ` · ${formatDateParts(time, dateFormat, locale)}`}`
  }

  const phase = (name: string, value: typeof details.nakshatra, extra?: string) => <>
    {name} · {words.planets[value.lord]}{extra && ` · ${extra}`}
    <small>{percent.format(value.remaining)} {labels.remaining}</small>
  </>
  const hora = (value: typeof details.hora) => value === null ? labels.unavailable : <>
    {words.planets[value.lord]}<small>{labels.horaSign} · {words.signs[value.sign]}</small>
  </>
  const { directions } = labels
  const coordinates = `${dms(Math.abs(birth.latitude))} ${directions[birth.latitude < 0 ? 1 : 0]} · ${dms(Math.abs(birth.longitude))} ${directions[birth.longitude < 0 ? 3 : 2]}`
  const { year, month, kind } = details.lunarCalendar
  const monthName = kind === 'regular' ? labels.months[month] : `${labels[kind]} ${labels.months[month]}`
  const tithiName = words.tithis[panchanga.tithi === 29 ? 15 : panchanga.tithi % 15]
  const tithi = panchanga.tithi % 15 === 14 ? tithiName : `${tithiName} · ${words.pakshas[panchanga.paksha]}`

  return [
    [copy.panchangaDate, formatDateParts(date, dateFormat, locale)],
    [copy.panchangaTime, clock(Temporal.PlainTime.from(input.time))],
    [copy.timeZone, <>UTC{birth.offset}{/^[A-Za-z]+\//.test(birth.timeZone) && <small>{birth.timeZone}</small>}</>],
    [copy.panchangaPlace, input.place ? <>{input.place}<small>{coordinates}</small></> : coordinates],
    [labels.yearMonth, `${labels.years[year]} · ${monthName}`],
    [labels.vedicWeekday, details.sunrise && details.weekdayLord
      ? `${atBirthplace(details.sunrise).toPlainDate().toLocaleString(locale, { weekday: 'long' })} · ${words.planets[details.weekdayLord]}`
      : labels.unavailable],
    [copy.tithi, phase(tithi, details.tithi, labels.nityas[details.tithi.nitya])],
    [copy.nakshatra, phase(words.nakshatras[panchanga.nakshatra], details.nakshatra, `${copy.pada} ${integer.format(panchanga.pada)}`)],
    [copy.yoga, phase(words.yogas[panchanga.yoga], details.yoga)],
    [copy.karana, phase(words.karanas[panchanga.karana], details.karana)],
    [labels.hora, hora(details.hora)],
    [labels.mahakalaHora, hora(details.mahakalaHora)],
    [labels.kaala, <>{details.kaala ? words.planets[details.kaala] : labels.unavailable}
      <small>{labels.mahakala} · {words.planets[details.mahakalaKaala]}</small></>],
    [copy.sunrise, eventTime(details.sunrise)],
    [copy.sunset, eventTime(details.sunset)],
    [labels.janmaGhatis, details.janmaGhatis === null ? labels.unavailable : precision(4).format(details.janmaGhatis)],
    [copy.method, <>{dms(report.ayanamsa, 2)}<small>{ayanamsaLabel(copy, input.method)}</small></>],
    [copy.moonSign, words.signs[panchanga.sign]],
  ]
}
