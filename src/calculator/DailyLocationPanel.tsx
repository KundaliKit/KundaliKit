import { useId, useRef, useState, type SubmitEvent } from 'react'
import { BirthInputError, readCoordinates, resolveTimeZone, suggestedTimeZone } from '../astro/birth.ts'
import { calendarMessages } from '../calendar/calendarLanguage.ts'
import type { Digits, SavedPlace } from '../settings/settings.ts'
import { messages, type Language } from '../shared/language.ts'
import CoordinatesInput from './CoordinatesInput.tsx'
import PlaceSearch from './PlaceSearch.tsx'
import './daily-location.css'

const labels = {
  en: { location: 'Location', choose: 'Choose a Location', change: 'Change Location', close: 'Close' },
  hi: { location: 'स्थान', choose: 'स्थान चुनें', change: 'स्थान बदलें', close: 'बंद करें' },
  kn: { location: 'ಸ್ಥಳ', choose: 'ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ', change: 'ಸ್ಥಳ ಬದಲಿಸಿ', close: 'ಮುಚ್ಚಿ' },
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
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [draft, setDraft] = useState(place)
  const [error, setError] = useState<'coordinates' | 'timeZone' | ''>('')
  const copy = messages[language]
  const words = labels[language]
  const number = new Intl.NumberFormat(`${language}-IN-u-nu-${digits}`, { useGrouping: false, maximumFractionDigits: 4 })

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
      if (dialog.current?.open) dialog.current.close()
      trigger.current?.focus()
      onApply(next, resolved)
    } catch (failure) {
      if (!(failure instanceof BirthInputError)) throw failure
      const field = failure.code === 'timeZone' ? 'timeZone' : 'coordinates'
      setError(field)
      document.getElementById(`${id}-${field}`)?.focus()
    }
  }

  const form = (
    <form className="daily-location-form" onSubmit={applyLocation} noValidate>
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
  )

  // A place that is already chosen is changed from a small link and dialog; the page's own picker stays inline.
  const name = place.place || (location ? `${number.format(location.latitude)}, ${number.format(location.longitude)}` : '')
  if (location && !expanded) return <div className="daily-location-compact">
    <button type="button" className="daily-location-link" ref={trigger} aria-haspopup="dialog"
      aria-label={`${label ?? words.location}: ${name}. ${words.change}`} title={location.timeZone}
      onClick={() => {
        changeDraft(place)
        dialog.current?.showModal()
      }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-7-2a2 2 0 1 0 .01 4A2 2 0 0 0 12 8Z" /></svg>
      <span>{name}</span>
    </button>
    <dialog className="daily-location-dialog" ref={dialog} aria-labelledby={`${id}-title`}
      onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
      <div className="daily-location-dialog-heading">
        <h2 id={`${id}-title`}>{words.change}</h2>
        <button type="button" className="daily-location-close" aria-label={words.close} onClick={() => dialog.current?.close()}>×</button>
      </div>
      {form}
    </dialog>
  </div>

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
    {form}
  </details>
}
