import { Temporal } from '@js-temporal/polyfill'
import type { ReactNode } from 'react'
import type { lunarEclipseDetails } from '../astro/eclipses.ts'
import type { DateFormat } from '../settings/settings.ts'
import { birthPanchangaWords, lunarMonthName } from '../shared/birthPanchangaLanguage.ts'
import { dailyPanchangaWords } from '../shared/dailyPanchangaSummary.ts'
import { formatDateParts } from '../shared/dateFormat.ts'
import { terms, type Language } from '../shared/language.ts'
import { eclipseMessages } from './eclipseLanguage.ts'

interface Props {
  details: NonNullable<ReturnType<typeof lunarEclipseDetails>>
  language: Language
  locale: string
  dateFormat: DateFormat
  timeZone: string
}

export function LunarEclipseDiagram({ details, language, locale, sparshaTime, mokshaTime, total, duration }:
  Pick<Props, 'details' | 'language' | 'locale'> & { sparshaTime: ReactNode; mokshaTime: ReactNode; total: boolean; duration: string }) {
  const copy = eclipseMessages[language]
  const words = copy.lunarDetails
  const number = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 0 })
  const contacts = [
    { id: 'sparsha', angle: details.sparshaAngle, time: sparshaTime },
    { id: 'moksha', angle: details.mokshaAngle, time: mokshaTime },
  ] as const

  return <figure className="eclipse-shadow-contacts">
    <figcaption>{words.shadowContacts}</figcaption>
    <div className="eclipse-shadow-layout">
      <div className="eclipse-compass" aria-hidden="true">
        {Object.entries(words.directions).map(([direction, label]) => <span key={direction} data-side={direction}>{label}</span>)}
        <div className="eclipse-compass-moon" data-total={total || undefined}>
          {/* Baggona's orientation places celestial east at the top and north at the left. */}
          {contacts.map(({ id, angle }) => <span key={id} className="eclipse-contact-ray" data-contact={id}
            style={{ transform: `rotate(${180 + angle}deg)` }}><span className="eclipse-contact-marker" data-contact={id} /></span>)}
        </div>
      </div>
      <dl className="eclipse-facts eclipse-shadow-legend">
        {contacts.map(({ id, angle, time }) => <div key={id} className="eclipse-shadow-contact">
          <dt>
            <span aria-hidden="true" className="eclipse-contact-marker" data-contact={id} />
            <span>{words[id]}</span><small>{number.format(Math.round(angle) % 360)}°</small>
          </dt>
          <dd>{time}</dd>
        </div>)}
        <div className="eclipse-shadow-duration"><dt>{copy.eclipseDuration}</dt><dd>{duration}</dd></div>
      </dl>
    </div>
    <p className="eclipse-timing-note">{words.positionAngle}</p>
  </figure>
}

export default function LunarEclipseDetails({ details, language, locale, dateFormat, timeZone }: Props) {
  const words = eclipseMessages[language].lunarDetails
  const lunar = terms[language]
  const { labels, pakshas } = dailyPanchangaWords[language]
  const number = new Intl.NumberFormat(locale, { useGrouping: false })
  const { calendar } = details
  const sunrise = calendar && Temporal.Instant.fromEpochMilliseconds(calendar.sunrise.getTime()).toZonedDateTimeISO(timeZone)

  return <dl className="eclipse-facts">
      <div><dt>{words.node}</dt><dd>{lunar.planets[details.node]}</dd></div>
      {details.nakshatras.length > 1 && <div><dt>{words.nakshatraSpan}</dt>
        <dd>{details.nakshatras.map(index => lunar.nakshatras[index]).join(' → ')}</dd></div>}
      {calendar && sunrise && <>
        <div><dt>{words.sunriseDate}</dt><dd>{formatDateParts(sunrise, dateFormat, locale)}</dd></div>
        <div><dt>{labels.shaka}</dt><dd>{number.format(calendar.shakaYear)}</dd></div>
        <div><dt>{labels.samvatsara}</dt><dd>{birthPanchangaWords[language].years[calendar.year]}</dd></div>
        <div><dt>{labels.masa}</dt><dd>{lunarMonthName(calendar, language)}</dd></div>
        <div><dt>{labels.tithi}</dt><dd>{pakshas[Math.floor(calendar.tithi / 15)]}{' '}
          {lunar.tithis[calendar.tithi === 29 ? 15 : calendar.tithi % 15]}</dd></div>
      </>}
  </dl>
}
