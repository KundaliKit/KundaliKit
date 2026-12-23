import { Temporal } from '@js-temporal/polyfill'
import { radians } from '../astro/angles.ts'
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

export default function LunarEclipseDetails({ details, language, locale, dateFormat, timeZone }: Props) {
  const words = eclipseMessages[language].lunarDetails
  const lunar = terms[language]
  const { labels, pakshas } = dailyPanchangaWords[language]
  const number = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 0 })
  const { calendar } = details
  const sunrise = calendar && Temporal.Instant.fromEpochMilliseconds(calendar.sunrise.getTime()).toZonedDateTimeISO(timeZone)
  const contacts = [
    { id: 'sparsha', angle: details.sparshaAngle },
    { id: 'moksha', angle: details.mokshaAngle },
  ] as const

  return <div className="eclipse-lunar-details">
    <figure className="eclipse-shadow-contacts">
      <figcaption>{words.shadowContacts}</figcaption>
      <div className="eclipse-shadow-layout">
        <div className="eclipse-compass" aria-hidden="true">
          {Object.entries(words.directions).map(([direction, label]) => <span key={direction} data-side={direction}>{label}</span>)}
          <div className="eclipse-compass-moon">
            {contacts.map(({ id, angle }) => {
              // Baggona's orientation places celestial east at the top and north at the left.
              const theta = angle * radians
              return <span key={id} className="eclipse-contact-marker" data-contact={id}
                style={{ left: `${50 - 50 * Math.cos(theta)}%`, top: `${50 - 50 * Math.sin(theta)}%` }} />
            })}
          </div>
        </div>
        <dl className="eclipse-facts eclipse-shadow-legend">
          {contacts.map(({ id, angle }) => <div key={id}>
            <dt><span aria-hidden="true" className="eclipse-contact-marker" data-contact={id} />{words[id]}</dt>
            <dd>{number.format(Math.round(angle) % 360)}°</dd>
          </div>)}
        </dl>
      </div>
      <p className="eclipse-timing-note">{words.positionAngle}</p>
    </figure>
    <dl className="eclipse-facts">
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
  </div>
}
