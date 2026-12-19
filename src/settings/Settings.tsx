import { useState, type FormEvent } from 'react'
import { Temporal } from '@js-temporal/polyfill'
import { suggestedTimeZone } from '../astro/birth.ts'
import CoordinatesInput from '../calculator/CoordinatesInput.tsx'
import { mobileMessages } from '../mobile/mobileLanguage.ts'
import { withBackLink } from '../mobile/mobileRoute.ts'
import AppPage from '../shared/AppPage.tsx'
import type { SavedPlace } from './settings.ts'
import type { CustomAyanamsa } from '../astro/ayanamsa.ts'
import { languages, type Language, type MessageCopy } from '../shared/language.ts'
import AyanamsaOptions from './AyanamsaOptions.tsx'
import CustomAyanamsas from './CustomAyanamsas.tsx'
import { formatDateParts } from '../shared/dateFormat.ts'
import type { ChartStyle, DateFormat, Digits, TimeFormat } from './settings.ts'

interface SettingsProps {
  copy: MessageCopy
  language: Language
  defaultLanguage: Language
  onChangeDefaultLanguage: (language: Language) => void
  places: SavedPlace[]
  onChangePlaces: (places: SavedPlace[], edit?: { previous: string; updated: SavedPlace }) => void
  defaultPlace: string
  onChangeDefaultPlace: (place: string) => void
  dateFormat: DateFormat
  onChangeDateFormat: (format: DateFormat) => void
  timeFormat: TimeFormat
  onChangeTimeFormat: (format: TimeFormat) => void
  chartStyle: ChartStyle
  onChangeChartStyle: (style: ChartStyle) => void
  defaultAyanamsa: string
  onChangeAyanamsa: (method: string) => void
  customAyanamsas: CustomAyanamsa[]
  onChangeCustomAyanamsas: (customs: CustomAyanamsa[]) => void
  digits: Digits
  onChangeDigits: (digits: Digits) => void
}

export default function Settings({ copy, language, defaultLanguage, onChangeDefaultLanguage, defaultAyanamsa, onChangeAyanamsa,
  customAyanamsas, onChangeCustomAyanamsas, digits, onChangeDigits, places, onChangePlaces, defaultPlace, onChangeDefaultPlace,
  dateFormat, onChangeDateFormat, timeFormat, onChangeTimeFormat, chartStyle, onChangeChartStyle }: SettingsProps) {
  const [place, setPlace] = useState({ place: '', latitude: '', longitude: '', timeZone: '' })
  const [editingPlace, setEditingPlace] = useState<string | null>(null)
  const [error, setError] = useState('')
  const words = mobileMessages[language]

  function addPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const entry = Object.fromEntries(Object.entries(place).map(([key, value]) => [key, value.trim()])) as unknown as SavedPlace
    const zone = suggestedTimeZone(entry.latitude, entry.longitude)
    try {
      if (!entry.place || !zone) throw new Error()
      if (entry.timeZone) Temporal.Now.instant().toZonedDateTimeISO(entry.timeZone)
    } catch { setError(copy.invalidPlace); return }
    if (places.some(item => item.place !== editingPlace && item.place.toLocaleLowerCase() === entry.place.toLocaleLowerCase())) {
      setError(copy.duplicatePlace)
      return
    }
    if (editingPlace !== null) {
      onChangePlaces(places.map(item => item.place === editingPlace ? entry : item), { previous: editingPlace, updated: entry })
    } else {
      onChangePlaces([...places, entry])
    }
    setPlace({ place: '', latitude: '', longitude: '', timeZone: '' })
    setEditingPlace(null)
    setError('')
  }

  function cancelEdit() {
    setPlace({ place: '', latitude: '', longitude: '', timeZone: '' })
    setEditingPlace(null)
    setError('')
  }

  function editPlace(item: SavedPlace) {
    setPlace({ ...item })
    setEditingPlace(item.place)
    setError('')
    document.getElementById('saved-place')?.focus()
  }

  function downloadPlaces() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(places, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'kundali-kit-places.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <AppPage title={copy.settings} className="settings-page" id="settings">
      <div className="settings-groups">
        <section className="panel panel-content settings-fields" aria-labelledby="display-preferences">
          <h2 id="display-preferences">{words.displayPreferences}</h2>
          <div className="settings-field">
            <label htmlFor="date-format">{copy.dateFormat}</label>
            <select id="date-format" value={dateFormat} onChange={event => onChangeDateFormat(event.target.value === 'mdy' ? 'mdy' : 'dmy')}>
              {(['dmy', 'mdy'] as const).map(format =>
                <option key={format} value={format}>{formatDateParts({ year: 1990, month: 8, day: 15 }, format, `${language}-IN-u-nu-${digits}`)}</option>)}
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="time-format">{copy.timeFormat}</label>
            <select id="time-format" value={timeFormat} onChange={event => onChangeTimeFormat(event.target.value === '24h' ? '24h' : '12h')}>
              <option value="12h">{copy.clock12}</option><option value="24h">{copy.clock24}</option>
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="default-language">{copy.defaultLanguage}</label>
            <select id="default-language" value={defaultLanguage} onChange={event => {
              const value = event.target.value
              if (value === 'en' || value === 'kn' || value === 'hi') onChangeDefaultLanguage(value)
            }}>
              {languages.map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="digits">{copy.digitsLabel}</label>
            <select id="digits" value={digits}
              onChange={(event) => onChangeDigits(event.target.value === 'knda' ? 'knda' : event.target.value === 'deva' ? 'deva' : 'latn')}>
              <option value="latn">{copy.englishDigits} (0–9)</option>
              <option value="knda">{copy.kannadaDigits} (೦–೯)</option>
              <option value="deva">{copy.devanagariDigits} (०–९)</option>
            </select>
          </div>
        </section>
        <section className="panel panel-content settings-fields" aria-labelledby="calculation-preferences">
          <h2 id="calculation-preferences">{words.calculationPreferences}</h2>
          <div className="settings-field">
            <label htmlFor="chart-style">{copy.chartStyle}</label>
            <select id="chart-style" value={chartStyle} onChange={event => onChangeChartStyle(event.target.value === 'north' ? 'north' : 'south')}>
              <option value="south">{copy.southIndian}</option><option value="north">{copy.northIndian}</option>
            </select>
          </div>
          <div className="settings-field settings-field-stacked">
            <label htmlFor="default-ayanamsa">{copy.defaultAyanamsa}</label>
            <select id="default-ayanamsa" aria-describedby="default-ayanamsa-hint" value={defaultAyanamsa}
              onChange={event => onChangeAyanamsa(event.target.value)}>
              <AyanamsaOptions copy={copy} customs={customAyanamsas} />
            </select>
            <p className="hint settings-field-note" id="default-ayanamsa-hint">{copy.defaultAyanamsaHint}</p>
          </div>
          <p className="hint"><a href={withBackLink('#calculations', location.hash)}>{copy.calculationConventions}</a></p>
        </section>
      </div>
      <section className="panel panel-content saved-places">
        <h2>{copy.savedPlaces}</h2>
        <form onSubmit={addPlace} className="saved-place-form" autoComplete="off">
          {(['place', 'timeZone'] as const).map(key => <div key={key}>
            <label htmlFor={`saved-${key}`}>{key === 'place' ? copy.panchangaPlace : copy.civilTimeZone}{key === 'timeZone' && ` (${copy.optional})`}</label>
            <input id={`saved-${key}`} value={place[key]} required={key !== 'timeZone'}
              placeholder={key === 'timeZone' ? suggestedTimeZone(place.latitude, place.longitude) || copy.automatic : undefined}
              onChange={event => setPlace({ ...place, [key]: event.target.value })} />
          </div>)}
          <CoordinatesInput id="saved-coordinates" latitude={place.latitude} longitude={place.longitude} copy={copy}
            onChange={coordinates => setPlace(current => ({ ...current, ...coordinates }))} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="saved-place-form-actions">
            <button className="button primary" type="submit">{editingPlace === null ? copy.addPlace : copy.savePlace}</button>
            {editingPlace !== null && <button className="button" type="button" onClick={cancelEdit}>{copy.cancelEdit}</button>}
          </div>
        </form>
        {places.length > 0 && <>
          <ul className="saved-place-list" role="list">
            {places.map((item, index) => <li key={item.place}>
              <div><strong className="saved-place-name">{item.place}</strong><span className="saved-place-coordinates">{item.latitude}, {item.longitude}{item.timeZone && ` · ${item.timeZone}`}</span></div>
              <div className="saved-place-actions">
                <button className="button default-place-button" type="button" aria-pressed={defaultPlace === item.place}
                  aria-label={`${defaultPlace === item.place ? copy.defaultPlace : copy.setDefaultPlace}: ${item.place}`}
                  onClick={() => onChangeDefaultPlace(defaultPlace === item.place ? '' : item.place)}>{defaultPlace === item.place ? copy.defaultPlace : copy.setDefaultPlace}</button>
                <button className="button icon-button" type="button" aria-label={`${copy.editPlace}: ${item.place}`} title={copy.editPlace} onClick={() => editPlace(item)}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg>
                </button>
                <button className="button icon-button" type="button" aria-label={`${copy.removePlace}: ${item.place}`} title={copy.removePlace} onClick={() => {
                  if (editingPlace === item.place) cancelEdit()
                  onChangePlaces(places.filter((_, i) => i !== index))
                }}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6" /></svg>
                </button>
              </div>
            </li>)}
          </ul>
          <button className="button" type="button" onClick={downloadPlaces}>{copy.downloadPlaces}</button>
        </>}
      </section>
      <CustomAyanamsas copy={copy} digits={digits} customs={customAyanamsas} onChange={onChangeCustomAyanamsas} />
    </AppPage>
  )
}
