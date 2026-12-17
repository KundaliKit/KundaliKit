import { useId, useRef, useState, type SubmitEvent } from 'react'
import { BirthInputError, readCoordinates, resolveTimeZone, suggestedTimeZone } from '../astro/birth.ts'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import type { Digits, SavedPlace } from '../settings/settings.ts'
import { messages, type Language } from '../shared/language.ts'
import CoordinatesInput from './CoordinatesInput.tsx'
import PlaceSearch from './PlaceSearch.tsx'
import './daily-location.css'

const labels = {
  en: { location: 'Location', choose: 'Choose a Location' },
  hi: { location: 'स्थान', choose: 'स्थान चुनें' },
  kn: { location: 'ಸ್ಥಳ', choose: 'ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ' },
}

function resolveDailyLocation(place: SavedPlace) {
  const point = readCoordinates(place.latitude, place.longitude)
  return { ...point, timeZone: resolveTimeZone(point, place.timeZone) }
}

export function readDailyLocation(place: SavedPlace | null | undefined) {
  if (!place) return null
  try { return resolveDailyLocation(place) } catch (error) {
    if (!(error instanceof BirthInputError)) throw error
    return null
  }
}

export interface DailyLocationSelection {
  place: SavedPlace
  location: ReturnType<typeof readDailyLocation>
  places: SavedPlace[]
  onApply: (place: SavedPlace, location: ReturnType<typeof resolveDailyLocation>) => void
}

interface Props extends DailyLocationSelection {
  language: Language
  digits: Digits
  label?: string
  expanded?: boolean
}

export default function DailyLocationPanel({ place, location, places, onApply, language, digits, label, expanded }: Props) {
  const id = useId()
  const details = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  const [draft, setDraft] = useState(place)
  const [error, setError] = useState<'coordinates' | 'timeZone' | ''>('')
  const copy = messages[language]
  const words = labels[language]
  const number = new Intl.NumberFormat(`${language}-IN-u-nu-${digits}`, { useGrouping: false, maximumFractionDigits: 4 })
  const saved = places.find(item => item.place === draft.place && item.latitude === draft.latitude &&
    item.longitude === draft.longitude && item.timeZone === draft.timeZone)

  function changeDraft(next: SavedPlace) {
    setDraft(next)
    setError('')
  }

  function applyLocation(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = { place: draft.place.trim(), latitude: draft.latitude.trim(), longitude: draft.longitude.trim(), timeZone: draft.timeZone.trim() }
    try {
      const resolved = resolveDailyLocation(next)
      changeDraft(next)
      if (details.current) details.current.open = false
      summary.current?.focus()
      onApply(next, resolved)
    } catch (failure) {
      if (!(failure instanceof BirthInputError)) throw failure
      const field = failure.code === 'timeZone' ? 'timeZone' : 'coordinates'
      setError(field)
      document.getElementById(`${id}-${field}`)?.focus()
    }
  }

  return <details className="panel disclosure daily-location" ref={details} open={expanded || !location}>
    <summary ref={summary}>
      <span className="daily-location-label">{label ?? words.location}</span>
      <span className="daily-location-value">
        {location ? <>
          {place.place || `${number.format(location.latitude)}, ${number.format(location.longitude)}`}
          <span className="daily-location-zone"> · {location.timeZone}</span>
        </> : words.choose}
      </span>
    </summary>
    <form className="daily-location-form" onSubmit={applyLocation} noValidate>
      {places.length > 0 && <div>
        <label htmlFor={`${id}-saved`}>{copy.savedPlaces}</label>
        <select id={`${id}-saved`} value={saved?.place ?? ''}
          onChange={event => {
            const selected = places.find(item => item.place === event.target.value)
            if (selected) changeDraft(selected)
          }}>
          <option value="" disabled>—</option>
          {places.map(item => <option key={item.place}>{item.place}</option>)}
        </select>
      </div>}
      <PlaceSearch id={`${id}-place`} placeName={draft.place} copy={copy} label={copy.panchangaPlace} places={places}
        onSelect={changeDraft} onNameChange={name => changeDraft({ place: name, latitude: '', longitude: '', timeZone: '' })} />
      <CoordinatesInput id={`${id}-coordinates`} latitude={draft.latitude} longitude={draft.longitude} copy={copy}
        invalid={error === 'coordinates'} onChange={coordinates => changeDraft({ ...draft, ...coordinates })} />
      <div>
        <label htmlFor={`${id}-timeZone`}>{copy.civilTimeZone} <small>({copy.optional})</small></label>
        <input id={`${id}-timeZone`} value={draft.timeZone} lang="en" autoCapitalize="none" spellCheck={false}
          placeholder={suggestedTimeZone(draft.latitude, draft.longitude) || copy.automatic}
          aria-invalid={error === 'timeZone' || undefined} aria-describedby={`${id}-zone-hint`}
          onChange={event => changeDraft({ ...draft, timeZone: event.target.value })} />
        <p className="hint" id={`${id}-zone-hint`}>{copy.timeZoneHint}</p>
      </div>
      {error && <p className="form-error" role="alert">{copy.error[error]}</p>}
      <div className="daily-location-actions"><button className="button primary" type="submit">{calendarMessages[language].applyLocation}</button></div>
    </form>
  </details>
}
