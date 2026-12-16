import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent, type SubmitEvent } from 'react'
import type { Appearance } from './settings/appearance.ts'
import AppearanceControls from './settings/AppearanceControls.tsx'
import CoordinatesInput from './calculator/CoordinatesInput.tsx'
import ClockFields from './calculator/ClockFields.tsx'
import DateInput from './calculator/DateInput.tsx'
import { BirthInputError, currentLocalTime, suggestedTimeZone, type BirthErrorCode } from './astro/birth.ts'
import { defaultAyanamsaMethod, isAyanamsaMethod, resolveAyanamsa, type CustomAyanamsa } from './astro/ayanamsa.ts'
import type { ReportData, ReportMode, Sex } from './astro/horoscope.ts'
import { languages, messages, type Language } from './shared/language.ts'
import { monitorAppUpdates, refreshForBuild, type AppAvailability } from './shared/appUpdates.ts'
import InstallApp from './offline/InstallApp.tsx'
import { clockHourFields, clockInputTime, readClockHour, type ClockDraft } from './shared/clockTime.ts'
import { calendarMessages } from './calendar/calendarLanguage.ts'
import { ghatiMessages } from './ghati/ghatiLanguage.ts'
import PlaceSearch from './calculator/PlaceSearch.tsx'
import Report from './report/Report.tsx'
import AyanamsaOptions from './settings/AyanamsaOptions.tsx'
import Settings from './settings/Settings.tsx'
import { readChartStyle, readCustomAyanamsas, readDateFormat, readDefaultAyanamsa, readDefaultLanguage, readDefaultPlace, readDigits, readTimeFormat, saveChartStyle, saveCustomAyanamsas, saveDateFormat, saveDefaultAyanamsa, saveDefaultLanguage, saveDefaultPlace, saveDigits, readSavedPlaces, savePlaces, saveTimeFormat, type ChartStyle, type DateFormat, type SavedPlace, type Digits, type TimeFormat } from './settings/settings.ts'

const emptyClock: ClockDraft = { hour: '', minute: '', second: '', period: 'am' }
const emptyBirth = { name: '', father: '', mother: '', gotra: '', sex: '' as Sex, date: '', clock: emptyClock,
  place: '', latitude: '', longitude: '', timeZone: '' }
const familyFields = ['father', 'mother', 'gotra'] as const
const repositoryUrl = 'https://github.com/KundaliKit/KundaliKit'
type BirthForm = typeof emptyBirth & { method: string }
type TextField = Exclude<keyof BirthForm, 'sex' | 'method' | 'clock'>
const PanchangaCalendar = lazy(() => import('./calendar/PanchangaCalendar.tsx'))
const GhatiCalculator = lazy(() => import('./ghati/GhatiCalculator.tsx'))
const CalculationConventions = lazy(() => import('./conventions/CalculationConventions.tsx'))

export default function App({ appearance }: { appearance: Appearance }) {
  const [defaultLanguage, setDefaultLanguage] = useState<Language>(readDefaultLanguage)
  const [language, setLanguage] = useState<Language>(defaultLanguage)
  const [pageHash, setPageHash] = useState(() => location.hash)
  const [customAyanamsas, setCustomAyanamsas] = useState(readCustomAyanamsas)
  const [defaultAyanamsa, setDefaultAyanamsa] = useState(() => readDefaultAyanamsa(customAyanamsas))
  const [digits, setDigits] = useState(readDigits)
  const [dateFormat, setDateFormat] = useState(readDateFormat)
  const [timeFormat, setTimeFormat] = useState(readTimeFormat)
  const currentTimeFormat = useRef(timeFormat)
  const [chartStyle, setChartStyle] = useState(readChartStyle)
  const [places, setPlaces] = useState(readSavedPlaces)
  const [defaultPlace, setDefaultPlace] = useState(() => {
    const saved = readDefaultPlace()
    return places.some(item => item.place === saved) ? saved : ''
  })
  const [birth, setBirth] = useState<BirthForm>(() => {
    const place = places.find(item => item.place === defaultPlace)
    return { ...emptyBirth, ...place, method: defaultAyanamsa }
  })
  const [mode, setMode] = useState<ReportMode>('horoscope')
  const [error, setError] = useState<BirthErrorCode | 'calculation' | 'defaultPlace' | ''>('')
  const [generating, setGenerating] = useState(false)
  const [report, setReport] = useState<ReportData | null>(null)
  const [availability, setAvailability] = useState<AppAvailability>({ offline: 'preparing', update: null })
  const headerRef = useRef<HTMLElement>(null)
  const reportRef = useRef<HTMLElement>(null)
  const restoreSelectorFocus = useRef(false)
  const attachReportSelector = useCallback((select: HTMLSelectElement | null) => {
    if (select && restoreSelectorFocus.current) {
      restoreSelectorFocus.current = false
      select.focus({ preventScroll: true })
    }
  }, [])
  const copy = messages[language]
  const calendar = calendarMessages[language]
  const ghati = ghatiMessages[language]
  const showSettings = pageHash === '#settings'
  const showCalendar = pageHash === '#calendar'
  const showGhati = pageHash === '#ghati'
  const showConventions = pageHash === '#calculations'
  const activeView = showCalendar ? 'calendar' : showGhati ? 'ghati' : mode
  const pageTitle = showSettings ? copy.settings : showCalendar ? calendar.title : showGhati ? ghati.title
    : showConventions ? copy.calculationConventions : ''
  const isHoroscope = mode === 'horoscope'
  const suggestedZone = suggestedTimeZone(birth.latitude, birth.longitude)

  useEffect(() => monitorAppUpdates(setAvailability), [])

  useEffect(() => {
    const navigate = () => setPageHash(location.hash)
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = pageTitle ? `${pageTitle} · ${copy.brand}` : copy.brand
  }, [language, copy.brand, pageTitle])

  useEffect(() => {
    const target = reportRef.current
    if (!report || !target?.getClientRects().length) return
    target.focus({ preventScroll: true })
    // Match the breakpoint where the report moves below the calculator.
    if (window.matchMedia('(max-width: 920px)').matches) {
      const headerHeight = headerRef.current?.getBoundingClientRect().height ?? 0
      window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - headerHeight, behavior: 'instant' })
    }
  }, [report])

  function updateBirth<Field extends keyof BirthForm>(name: Field, value: BirthForm[Field]) {
    setBirth((current) => ({ ...current, [name]: value }))
    setError('')
  }

  function changePlaces(next: SavedPlace[], edit?: { previous: string; updated: SavedPlace }) {
    savePlaces(next)
    setPlaces(next)
    if (edit) {
      setBirth(current => current.place === edit.previous ? { ...current, ...edit.updated } : current)
      if (defaultPlace === edit.previous) {
        saveDefaultPlace(edit.updated.place)
        setDefaultPlace(edit.updated.place)
      }
      return
    }
    if (defaultPlace) {
      const replacement = next.find(item => item.place.toLocaleLowerCase() === defaultPlace.toLocaleLowerCase())
      if (!replacement) {
        saveDefaultPlace('')
        setDefaultPlace('')
      } else if (replacement.place !== defaultPlace || replacement !== places.find(item => item.place === defaultPlace)) {
        saveDefaultPlace(replacement.place)
        setDefaultPlace(replacement.place)
        setBirth(current => current.place === defaultPlace ? { ...current, ...replacement } : current)
      }
    }
  }

  function changeDefaultPlace(name: string) {
    saveDefaultPlace(name)
    setDefaultPlace(name)
    const selected = places.find(item => item.place === name)
    if (selected) {
      setBirth(current => ({ ...current, ...selected }))
      setError('')
    }
  }

  function changeDefaultLanguage(next: Language) {
    saveDefaultLanguage(next)
    setDefaultLanguage(next)
    setLanguage(next)
  }

  function changeDefaultAyanamsa(method: string) {
    saveDefaultAyanamsa(method)
    setDefaultAyanamsa(method)
    updateBirth('method', method)
  }

  function changeCustomAyanamsas(next: CustomAyanamsa[]) {
    saveCustomAyanamsas(next)
    setCustomAyanamsas(next)
    const exists = (id: string) => isAyanamsaMethod(id) || next.some(custom => custom.id === id)
    const nextDefault = exists(defaultAyanamsa) ? defaultAyanamsa : defaultAyanamsaMethod
    if (nextDefault !== defaultAyanamsa) {
      saveDefaultAyanamsa(nextDefault)
      setDefaultAyanamsa(nextDefault)
    }
    setBirth(current => exists(current.method) ? current : { ...current, method: nextDefault })
  }

  function changeDigits(next: Digits) {
    saveDigits(next)
    setDigits(next)
  }

  function changeDateFormat(next: DateFormat) {
    saveDateFormat(next)
    setDateFormat(next)
  }

  function changeTimeFormat(next: TimeFormat) {
    const previous = currentTimeFormat.current
    currentTimeFormat.current = next
    setBirth(current => {
      const hour = readClockHour(current.clock.hour, current.clock.period, previous)
      return hour === null ? current : { ...current, clock: { ...current.clock, ...clockHourFields(hour, next) } }
    })
    saveTimeFormat(next)
    setTimeFormat(next)
    setError(current => current === 'time' ? '' : current)
  }

  function changeChartStyle(next: ChartStyle) {
    saveChartStyle(next)
    setChartStyle(next)
  }

  function formatDigits(text: string) {
    const characters = digits === 'deva' ? '०१२३४५६७८९' : digits === 'knda' ? '೦೧೨೩೪೫೬೭೮೯' : ''
    return characters ? text.replace(/[0-9]/g, (digit) => characters[Number(digit)]) : text
  }

  function field(name: TextField) {
    return {
      id: name,
      name,
      value: birth[name],
      onChange: (event: ChangeEvent<HTMLInputElement>) => updateBirth(name, event.target.value),
    }
  }

  function selectPlace(selection: SavedPlace) {
    setBirth((current) => ({ ...current, ...selection, timeZone: selection.timeZone || '' }))
    setError('')
  }

  async function generateNow() {
    if (generating) return
    const saved = places.find(item => item.place === defaultPlace)
    if (!saved) { setError('defaultPlace'); return }
    setGenerating(true)
    setError('')
    try {
      const zone = saved.timeZone.trim() || suggestedTimeZone(saved.latitude, saved.longitude)
      if (!zone) throw new BirthInputError('coordinates')
      let current
      try { current = currentLocalTime(new Date(), zone) } catch { throw new BirthInputError('timeZone') }
      const nextBirth = { ...birth, ...saved, date: current.date }
      const { clock: _clock, name, father, mother, gotra, place, method, ...input } = nextBirth
      const { generateHoroscope } = await import('./astro/horoscope.ts')
      const next = generateHoroscope({ ...input, method: resolveAyanamsa(method, customAyanamsas), time: `${current.hour}:${current.minute}`, place: place.trim(), name: name.trim(),
        father: father.trim(), mother: mother.trim(), gotra: gotra.trim(), disambiguation: current.disambiguation }, mode)
      setBirth({ ...nextBirth, clock: {
        ...clockHourFields(Number(current.hour), currentTimeFormat.current), minute: current.minute, second: '',
      } })
      setReport(next)
    } catch (failure) {
      if (!(failure instanceof BirthInputError)) console.error(failure)
      setError(failure instanceof BirthInputError ? failure.code : 'calculation')
    } finally { setGenerating(false) }
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (generating) return
    const form = event.currentTarget
    setGenerating(true)
    setError('')
    try {
      const { clock, name, father, mother, gotra, place, method, ...input } = birth
      const time = clockInputTime(clock, timeFormat)
      const { generateHoroscope } = await import('./astro/horoscope.ts')
      const next = generateHoroscope({ ...input, method: resolveAyanamsa(method, customAyanamsas), time, place: place.trim(), name: name.trim(),
        father: father.trim(), mother: mother.trim(), gotra: gotra.trim() }, mode)
      setReport(next)
    } catch (failure) {
      if (!(failure instanceof BirthInputError)) console.error(failure)
      const code = failure instanceof BirthInputError ? failure.code : 'calculation'
      setError(code)
      if (code === 'time') form.querySelector<HTMLInputElement>('#hour')?.focus()
      if (code === 'date') form.querySelector<HTMLInputElement>('#date')?.focus()
      if (code === 'timeZone' || code === 'ambiguousTime') {
        const details = form.querySelector<HTMLDetailsElement>('.timezone-details')
        if (details) details.open = true
        form.querySelector<HTMLInputElement>('#timeZone')?.focus()
      }
    } finally {
      setGenerating(false)
    }
  }

  const reportSelector = <div className="report-mode">
    <select aria-label={copy.reportType} id="report-type" ref={attachReportSelector} value={activeView}
      onChange={event => {
        const choice = event.target.value
        if (choice === 'calendar' || choice === 'ghati') {
          restoreSelectorFocus.current = true
          location.hash = choice
        } else if (choice === 'horoscope' || choice === 'panchanga') {
          setMode(choice)
          setError('')
          if (showCalendar || showGhati) {
            restoreSelectorFocus.current = true
            location.hash = ''
          }
        }
      }}>
      <option value="horoscope">{copy.horoscope}</option>
      <option value="panchanga">{copy.panchangaReport}</option>
      <option value="calendar">{calendar.nav}</option>
      <option value="ghati">{ghati.nav}</option>
    </select>
  </div>

  return (
    <>
      <header className="site-header" ref={headerRef}>
        <div className="shell header-content">
          <a className="brand" href="#"><img className="brand-mark" src={`${import.meta.env.BASE_URL}app-icon.png`} alt="" width="36" height="36" /><span className="brand-name">{copy.brand}</span></a>
          <div className="header-actions">
            <button type="button" className="button language-trigger" popoverTarget="language-options" aria-label={copy.language} title={copy.language}>
              <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 4 6 4 9s-1 6-4 9c-3-3-4-6-4-9s1-6 4-9Z" /></svg>
            </button>
            <div id="language-options" className="appearance-panel language-panel" popover="auto">
              <div className="segments" role="group" aria-label={copy.language}>
                {languages.map(([code, label]) =>
                  <button type="button" key={code} lang={code} aria-pressed={language === code} onClick={() => {
                    setLanguage(code)
                    document.getElementById('language-options')?.hidePopover()
                  }}>{label}</button>)}
              </div>
            </div>
            <AppearanceControls copy={copy} initial={appearance} />
            <a className="button github-link" href={repositoryUrl} target="_blank" rel="noopener noreferrer"
              aria-label={copy.githubLink} title={copy.githubLink}>
              <svg aria-hidden="true" width="19" height="19" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
            </a>
            {import.meta.env.PROD && 'serviceWorker' in navigator && <InstallApp copy={copy} offline={availability.offline} />}
            <a className="button settings-link" href="#settings" aria-current={showSettings ? 'page' : undefined}
              aria-label={copy.settings} title={copy.settings}>
              <span aria-hidden="true" className="settings-icon">⚙︎</span>
            </a>
          </div>
        </div>
        {availability.update && <div className="update-notice" role="status">
          <span>{copy.updateAvailable}</span>
          <button className="button" type="button" onClick={() => {
            if (availability.update) refreshForBuild(availability.update)
          }}>{copy.refreshApp}</button>
        </div>}
      </header>
      {showSettings && <Settings copy={copy} defaultLanguage={defaultLanguage} onChangeDefaultLanguage={changeDefaultLanguage} defaultAyanamsa={defaultAyanamsa} onChangeAyanamsa={changeDefaultAyanamsa}
        customAyanamsas={customAyanamsas} onChangeCustomAyanamsas={changeCustomAyanamsas}
        digits={digits} onChangeDigits={changeDigits} places={places} onChangePlaces={changePlaces} defaultPlace={defaultPlace} onChangeDefaultPlace={changeDefaultPlace}
        dateFormat={dateFormat} onChangeDateFormat={changeDateFormat} timeFormat={timeFormat} onChangeTimeFormat={changeTimeFormat} chartStyle={chartStyle} onChangeChartStyle={changeChartStyle} />}
      {showCalendar && <Suspense fallback={<main className="shell" role="status">{copy.working}</main>}>
        <PanchangaCalendar language={language} digits={digits} timeFormat={timeFormat} places={places} reportSelector={reportSelector}
          initialPlace={{ place: birth.place, latitude: birth.latitude, longitude: birth.longitude, timeZone: birth.timeZone }} />
      </Suspense>}
      {showGhati && <Suspense fallback={<main className="shell" role="status">{copy.working}</main>}>
        <GhatiCalculator place={places.find(place => place.place === defaultPlace)} language={language}
          digits={digits} dateFormat={dateFormat} timeFormat={timeFormat} reportSelector={reportSelector} />
      </Suspense>}
      {showConventions && <Suspense fallback={null}>
        <CalculationConventions language={language} formatDigits={formatDigits} />
      </Suspense>}
      <main className="shell" hidden={showSettings || showCalendar || showGhati || showConventions}>
        <div className="intro">
          <div>
            <h1>{isHoroscope ? copy.title : copy.calculatePanchanga}</h1>
            <p>{isHoroscope ? copy.intro : copy.panchangaIntro}</p>
          </div>
          {!showCalendar && !showGhati && reportSelector}
        </div>
        <div className={`workspace${report ? "" : " workspace-empty"}`}>
          <form className="panel birth-form" onSubmit={submit} noValidate autoComplete="off">
            <div className="form-heading"><h2>{isHoroscope ? copy.birthDetails : copy.panchangaDetails}</h2>
              <button className="button secondary" type="button" disabled={generating} onClick={generateNow}>{copy.currentTime}</button>
            </div>
            <div className="form-fields">
              {isHoroscope && <div>
                <label htmlFor="name">{copy.name} <small>({copy.optional})</small></label>
                <input {...field('name')} lang={language} autoComplete="off" placeholder={copy.nameHint} maxLength={120} />
              </div>}

              <div className="field-pair birth-when">
                <div><label htmlFor="date">{isHoroscope ? copy.date : copy.panchangaDate}</label>
                  <DateInput value={birth.date} format={dateFormat} locale={`${language}-IN-u-nu-${digits}`} invalid={error === 'date'} onChange={value => updateBirth('date', value)} />
                </div>
                <div role="group" aria-labelledby="time-label" aria-describedby="time-hint">
                  <span className="field-label" id="time-label">{isHoroscope ? copy.time : copy.panchangaTime}</span>
                  <ClockFields value={birth.clock} format={timeFormat} copy={copy} invalid={error === 'time'} onChange={clock => updateBirth('clock', clock)} />
                  <p className="hint" id="time-hint">{formatDigits(timeFormat === '12h' ? copy.clock12Hint : copy.clockHint)}</p>
                </div>
              </div>

              <fieldset className="location-fields">
                <PlaceSearch placeName={birth.place} places={places} onNameChange={value => {
                  setBirth(current => ({ ...current, place: value, latitude: '', longitude: '', timeZone: '' }))
                  setError('')
                }}
                  onSelect={selectPlace} copy={copy} label={isHoroscope ? copy.place : copy.panchangaPlace} />
                <CoordinatesInput id="coordinates" latitude={birth.latitude} longitude={birth.longitude} copy={copy}
                  invalid={error === 'coordinates'} onChange={coordinates => { setBirth(current => ({ ...current, ...coordinates })); setError('') }} />
                <details className="timezone-details"><summary>{copy.timeZone} <small>({copy.optional})</small></summary>
                  <label className="visually-hidden" htmlFor="timeZone">{copy.timeZone}</label>
                  <input {...field('timeZone')} lang="en" placeholder={suggestedZone || copy.automatic} aria-describedby="time-zone-hint" autoCapitalize="none" spellCheck={false} />
                  <p className="hint" id="time-zone-hint">{copy.timeZoneHint}</p>
                </details>
              </fieldset>

              <div>
                <label htmlFor="method">{copy.method}</label>
                <select id="method" name="method" value={birth.method} onChange={(event) => updateBirth('method', event.target.value)}>
                  <AyanamsaOptions copy={copy} customs={customAyanamsas} />
                </select>
              </div>
              {isHoroscope && <details className="family-fields">
                <summary>{copy.familyDetails} <small>({copy.optional})</small></summary>
                <div className="field-pair">
                  {familyFields.map((name) => <div key={name}>
                    <label htmlFor={name}>{copy[name]}</label><input {...field(name)} lang={language} maxLength={120} />
                  </div>)}
                  <div>
                    <label htmlFor="sex">{copy.sex}</label>
                    <select id="sex" name="sex" value={birth.sex} onChange={(event) => {
                      const { value } = event.target
                      updateBirth('sex', value === 'male' || value === 'female' ? value : '')
                    }}>
                      <option value="">—</option><option value="male">{copy.male}</option><option value="female">{copy.female}</option>
                    </select>
                  </div>
                </div>
              </details>}
              {error && <p role="alert" className="form-error">{error === 'defaultPlace' ? <>{copy.missingDefaultPlace} <a href="#settings">{copy.settings}</a></>
                : error === 'timeZone' ? copy.error.timeZone : formatDigits(error === 'time' && timeFormat === '12h' ? copy.clock12Error : copy.error[error])}</p>}
              <button className="button primary" type="submit" disabled={generating}>
                {generating ? copy.working : copy[mode === 'panchanga' ? 'calculatePanchanga' : 'generate']}
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12h18m-7-7 7 7-7 7" />
                </svg>
              </button>
            </div>
          </form>
          {report && <Report key={`${report.mode}:${report.birth.instant.toISOString()}`} report={report}
            language={language} digits={digits} dateFormat={dateFormat} timeFormat={timeFormat} chartStyle={chartStyle} reportRef={reportRef} />}
        </div>
      </main>
      <footer className="site-footer">
        <div className="shell footer-content">
          <p><strong>{copy.privacyLocalData}</strong> {copy.privacyLocalCalculations}</p>
          <p className="footer-license">
            <span>© {formatDigits('2026')} {copy.brand}</span>
            <a href="#calculations" aria-current={showConventions ? 'page' : undefined}>{copy.calculationConventions}</a>
            <a href={`${import.meta.env.BASE_URL}LICENSE`}>{copy.license}</a>
            <a className="footer-github" href={repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={copy.githubLink}>GitHub</a>
          </p>
        </div>
      </footer>
    </>
  )
}

