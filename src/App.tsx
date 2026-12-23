import { Temporal } from '@js-temporal/polyfill'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type SubmitEvent } from 'react'
import { saveAppearance, type Appearance } from './settings/appearance.ts'
import AppearanceControls from './settings/AppearanceControls.tsx'
import CoordinatesInput from './calculator/CoordinatesInput.tsx'
import ClockFields from './calculator/ClockFields.tsx'
import DateInput from './calculator/DateInput.tsx'
import { dateFormatPattern, formatDateParts } from './shared/dateFormat.ts'
import { readDailyLocation, type DailyLocationSelection } from './calculator/DailyLocationPanel.tsx'
import { BirthInputError, currentLocalTime, suggestedTimeZone, type BirthErrorCode } from './astro/birth.ts'
import { defaultAyanamsaMethod, isAyanamsaMethod, resolveAyanamsa, type CustomAyanamsa } from './astro/ayanamsa.ts'
import type { ReportData, ReportMode, Sex } from './astro/horoscope.ts'
import { languages, messages, type Language } from './shared/language.ts'
import AppPage from './shared/AppPage.tsx'
import { monitorAppUpdates, refreshForBuild, type AppAvailability } from './shared/appUpdates.ts'
import InstallApp from './offline/InstallApp.tsx'
import { clockHourFields, clockInputTime, formatClockTime, readClockHour, type ClockDraft } from './shared/clockTime.ts'
import { eclipseMessages } from './eclipses/eclipseLanguage.ts'
import { ghatiMessages } from './ghati/ghatiLanguage.ts'
import PlaceSearch from './calculator/PlaceSearch.tsx'
import Report from './report/Report.tsx'
import AyanamsaOptions from './settings/AyanamsaOptions.tsx'
import Settings from './settings/Settings.tsx'
import { MobileIcon, MoreTools, SiteNavigation } from './mobile/MobileNavigation.tsx'
import { mobileMessages } from './mobile/mobileLanguage.ts'
import { useAppNavigation } from './mobile/useAppNavigation.ts'
import { backLink, isAppRoute, isMobileViewport, parseMobileDate, readDailyPlace, saveDailyPlace, subscribeMobileViewport, withBackLink } from './mobile/mobileRoute.ts'
import { readChartStyle, readCustomAyanamsas, readDateFormat, readDefaultAyanamsa, readDefaultLanguage, readDefaultPlace, readDigits, readTimeFormat, saveChartStyle, saveCustomAyanamsas, saveDateFormat, saveDefaultAyanamsa, saveDefaultLanguage, saveDefaultPlace, saveDigits, readSavedPlaces, savePlaces, saveTimeFormat, type ChartStyle, type DateFormat, type SavedPlace, type Digits, type TimeFormat } from './settings/settings.ts'

const emptyClock: ClockDraft = { hour: '', minute: '', second: '', period: 'am' }
const emptyPlace = { place: '', latitude: '', longitude: '', timeZone: '' }
const emptyBirth = { name: '', father: '', mother: '', gotra: '', sex: '' as Sex, date: '', clock: emptyClock, ...emptyPlace }
const familyFields = ['father', 'mother', 'gotra'] as const
const repositoryUrl = 'https://github.com/KundaliKit/KundaliKit'
type BirthForm = typeof emptyBirth & { method: string }
type TextField = Exclude<keyof BirthForm, 'sex' | 'method' | 'clock'>
const LocationPage = lazy(() => import('./calculator/LocationPage.tsx'))
const GhatiCalculator = lazy(() => import('./ghati/GhatiCalculator.tsx'))
const EclipsePage = lazy(() => import('./eclipses/EclipsePage.tsx'))
const CalculationConventions = lazy(() => import('./conventions/CalculationConventions.tsx'))
const MobileAstro = lazy(() => import('./mobile/MobileAstro.tsx'))

export default function App({ appearance }: { appearance: Appearance }) {
  const [defaultLanguage, setDefaultLanguage] = useState<Language>(readDefaultLanguage)
  const [language, setLanguage] = useState<Language>(defaultLanguage)
  const { pageHash, goBack, interceptBack } = useAppNavigation()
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
  const [dailyPlace, setDailyPlace] = useState(readDailyPlace)
  const mobile = useSyncExternalStore(subscribeMobileViewport, isMobileViewport)
  const [look, setLook] = useState(appearance)
  const changeLook = (next: Appearance) => {
    setLook(next)
    saveAppearance(next)
  }
  const [error, setError] = useState<BirthErrorCode | 'calculation' | 'defaultPlace' | ''>('')
  const [generating, setGenerating] = useState(false)
  const [report, setReport] = useState<ReportData | null>(null)
  // Wide screens fold the form away once there is a report; narrow ones always show it above.
  const [formOpen, setFormOpen] = useState(false)
  const [availability, setAvailability] = useState<AppAvailability>({ offline: 'preparing', update: null })
  const headerRef = useRef<HTMLElement>(null)
  const reportRef = useRef<HTMLElement>(null)
  const copy = messages[language]
  const ghati = ghatiMessages[language]
  const mobileCopy = mobileMessages[language]
  const [route, subroute, routeDate, locationDate] = pageHash.slice(1).split('?')[0].split('/')
  const showSettings = route === 'settings'
  const showGhati = route === 'ghati'
  const showEclipses = route === 'eclipses'
  const showConventions = route === 'calculations'
  const showLocation = route === 'location'
  const showMore = route === 'more'
  const astroView = route === 'panchang' || route === 'clock' || route === 'planets' ? route
    : route === 'home' || !isAppRoute(route) ? 'home' : null
  const mode: ReportMode = 'horoscope'
  const hiddenCalculator = route !== 'horoscope'
  const activeTab = astroView === 'home' ? 'home' : astroView === 'panchang' || (astroView === 'planets' && subroute === 'panchang') ? 'panchanga'
    : showEclipses ? 'eclipse' : route === 'horoscope' ? 'horoscope' : 'more'
  const activeTabIsPage = astroView === 'home' || astroView === 'panchang' || showEclipses || route === 'horoscope' || showMore
  const locationBack = subroute === 'panchang' ? `#panchang${parseMobileDate(routeDate) ? '/' + routeDate : ''}`
    : subroute === 'planets' && routeDate === 'panchang' ? `#planets/panchang${parseMobileDate(locationDate) ? '/' + locationDate : ''}`
      : subroute === 'planets' && routeDate === 'clock' ? '#planets/clock'
        : subroute === 'clock' || subroute === 'more' || subroute === 'planets' ? '#' + subroute : '#home'
  const fallbackBack = showLocation ? locationBack
    : astroView === 'planets' && subroute === 'panchang' ? `#panchang${parseMobileDate(routeDate) ? '/' + routeDate : ''}`
      : astroView === 'planets' && subroute === 'clock' ? '#clock'
        : ['planets', 'ghati', 'settings', 'calculations'].includes(route) ? '#more' : '#home'
  const backHref = backLink(pageHash, fallbackBack)
  const pageTitle = showSettings ? copy.settings : showGhati ? ghati.title : showEclipses ? eclipseMessages[language].title
    : showConventions ? copy.calculationConventions : showLocation ? mobileCopy.changeLocation : showMore ? mobileCopy.more
      : astroView === 'panchang' ? mobileCopy.panchanga : astroView === 'clock' ? mobileCopy.clock : astroView === 'planets' ? copy.positions
        : route === 'horoscope' ? copy.horoscope : ''
  const savedDefaultPlace = places.find(item => item.place === defaultPlace)
  const selectedDailyPlace = dailyPlace ?? savedDefaultPlace
  const resolvedDailyLocation = useMemo(() => readDailyLocation(selectedDailyPlace), [selectedDailyPlace])
  const locationSelection: DailyLocationSelection = {
    place: selectedDailyPlace ?? emptyPlace, location: resolvedDailyLocation, places, onApply: changeDailyPlace,
  }
  const visibleReport = report?.mode === mode ? report : null
  const formCollapsed = visibleReport !== null && !formOpen
  const suggestedZone = suggestedTimeZone(birth.latitude, birth.longitude)
  const loadingPage = <main className="shell app-page" role="status">{copy.working}</main>

  useEffect(() => monitorAppUpdates(setAvailability), [])

  useEffect(() => setError(''), [pageHash])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = pageTitle ? `${pageTitle} · ${copy.brand}` : copy.brand
  }, [language, copy.brand, pageTitle])

  useEffect(() => {
    const target = reportRef.current
    if (!report || !target?.getClientRects().length) return
    target.focus({ preventScroll: true })
    const headerHeight = headerRef.current?.getBoundingClientRect().height ?? 0
    // Narrow screens go to the report. Wide ones keep the folded form in view,
    // moving only when folding it has left the top of the report behind.
    const narrow = window.matchMedia('(max-width: 920px)').matches
    const view = narrow ? target : target.parentElement!
    if (narrow || view.getBoundingClientRect().top < headerHeight) {
      window.scrollTo({ top: window.scrollY + view.getBoundingClientRect().top - headerHeight, behavior: 'instant' })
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
    changeDailyPlace(null)
    const selected = places.find(item => item.place === name)
    if (selected) {
      setBirth(current => ({ ...current, ...selected }))
      setError('')
    }
  }

  function changeDailyPlace(place: SavedPlace | null) {
    saveDailyPlace(place)
    setDailyPlace(place)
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
    const saved = selectedDailyPlace
    if (!saved) { setError('defaultPlace'); setFormOpen(true); return }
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
      setFormOpen(false)
    } catch (failure) {
      if (!(failure instanceof BirthInputError)) console.error(failure)
      setError(failure instanceof BirthInputError ? failure.code : 'calculation')
      setFormOpen(true)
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
      setFormOpen(false)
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

  return (
    <>
      <button type="button" className="button skip-link" onClick={() => {
        document.querySelector<HTMLElement>('main:not([hidden]) h1')?.focus()
      }}>{mobileCopy.skipToContent}</button>
      <header className="site-header" ref={headerRef}>
        <div className="shell header-content">
          <div className="header-identity">
            {mobile && astroView !== 'home' && <a className="app-back" href={backHref} onClick={interceptBack} aria-label={mobileCopy.back} title={mobileCopy.back}>
              <MobileIcon name="left" />
            </a>}
            <a className="brand" href="#home"><img className="brand-mark" src={`${import.meta.env.BASE_URL}app-icon.png`} alt="" width="36" height="36" /><span className="brand-name">{copy.brand}</span></a>
          </div>
          {!mobile && <SiteNavigation language={language} active={activeTab} activeIsPage={activeTabIsPage} />}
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
            {!mobile && <AppearanceControls copy={copy} appearance={look} onChange={changeLook} />}
            <a className="button github-link" href={repositoryUrl} target="_blank" rel="noopener noreferrer"
              aria-label={copy.githubLink} title={copy.githubLink}>
              <svg aria-hidden="true" width="19" height="19" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
            </a>
            {mobile && <InstallApp copy={copy} offline={availability.offline} />}
            <a className="button settings-link" href={showSettings ? '#settings' : withBackLink('#settings', pageHash)} aria-current={showSettings ? 'page' : undefined}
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
      {showSettings && <Settings copy={copy} language={language} defaultLanguage={defaultLanguage} onChangeDefaultLanguage={changeDefaultLanguage} defaultAyanamsa={defaultAyanamsa} onChangeAyanamsa={changeDefaultAyanamsa}
        customAyanamsas={customAyanamsas} onChangeCustomAyanamsas={changeCustomAyanamsas}
        digits={digits} onChangeDigits={changeDigits} places={places} onChangePlaces={changePlaces} defaultPlace={defaultPlace} onChangeDefaultPlace={changeDefaultPlace}
        dateFormat={dateFormat} onChangeDateFormat={changeDateFormat} timeFormat={timeFormat} onChangeTimeFormat={changeTimeFormat} chartStyle={chartStyle} onChangeChartStyle={changeChartStyle} />}
      {astroView && <Suspense fallback={loadingPage}>
        <MobileAstro key={astroView === 'planets' ? pageHash : astroView} view={astroView}
          pageHash={pageHash} date={astroView === 'planets' ? routeDate : subroute} dailyLocation={locationSelection} chartStyle={chartStyle}
          language={language} digits={digits} dateFormat={dateFormat} timeFormat={timeFormat}
          method={resolveAyanamsa(defaultAyanamsa, customAyanamsas)} />
      </Suspense>}
      {showMore && <MoreTools appearance={look} onAppearanceChange={changeLook} language={language} digits={digits} dailyLocation={locationSelection} repositoryUrl={repositoryUrl} />}
      {showLocation && <Suspense fallback={loadingPage}>
        <LocationPage key={pageHash} title={mobileCopy.changeLocation} language={language} digits={digits}
          dailyLocation={{ ...locationSelection, onApply: place => {
            changeDailyPlace(place)
            goBack(backHref)
          } }} />
      </Suspense>}
      {showGhati && <Suspense fallback={loadingPage}>
        <GhatiCalculator dailyLocation={locationSelection} language={language}
          digits={digits} dateFormat={dateFormat} timeFormat={timeFormat} />
      </Suspense>}
      {showEclipses && <Suspense fallback={loadingPage}>
        <EclipsePage dailyLocation={locationSelection} language={language} digits={digits} dateFormat={dateFormat} timeFormat={timeFormat}
          method={resolveAyanamsa(defaultAyanamsa, customAyanamsas)} year={subroute} />
      </Suspense>}
      {showConventions && <Suspense fallback={loadingPage}>
        <CalculationConventions language={language} formatDigits={formatDigits} />
      </Suspense>}
      <AppPage key={mode} title={copy.title}
        description={copy.intro} hidden={hiddenCalculator}>
        <div className="workspace">
          <form className={`panel birth-form${formCollapsed ? ' collapsed' : ''}`} onSubmit={submit} onChange={() => setFormOpen(true)} noValidate autoComplete="off">
            <div className="form-heading"><h2>{copy.birthDetails}</h2>
              {visibleReport && <p className="form-summary">{[
                visibleReport.input.name,
                formatDateParts(Temporal.PlainDate.from(visibleReport.input.date), dateFormat, `${language}-IN-u-nu-${digits}`),
                formatClockTime(Temporal.PlainTime.from(visibleReport.input.time), `${language}-IN-u-nu-${digits}`, timeFormat, visibleReport.input.time.length > 5 ? 'medium' : 'short'),
                visibleReport.input.place,
              ].filter(Boolean).join(' · ')}</p>}
              <div className="form-actions">
                <button className="button secondary" type="button" disabled={generating} onClick={generateNow}>{copy.currentTime}</button>
                {visibleReport && <button className="button secondary form-toggle" type="button" aria-expanded={!formCollapsed} aria-controls="birth-fields"
                  onClick={() => setFormOpen(open => !open)}>{formCollapsed ? copy.editDetails : copy.hideDetails}</button>}
              </div>
            </div>
            <div className="form-fields" id="birth-fields">
              {/* The columns only take shape on wide screens; elsewhere the fields stack in this order. */}
              <div className="form-column">
                <div>
                  <label htmlFor="name">{copy.name} <small>({copy.optional})</small></label>
                  <input {...field('name')} lang={language} autoComplete="off" placeholder={copy.nameHint} maxLength={120} />
                </div>

                <div className="field-pair birth-when">
                  <div><label htmlFor="date">{copy.date} <small>({dateFormatPattern(dateFormat, `${language}`)})</small></label>
                    <DateInput value={birth.date} format={dateFormat} locale={`${language}-IN-u-nu-${digits}`} invalid={error === 'date'} onChange={value => updateBirth('date', value)} />
                  </div>
                  <div role="group" aria-labelledby="time-label" aria-describedby="time-hint">
                    <span className="field-label" id="time-label">{copy.time}</span>
                    <ClockFields value={birth.clock} format={timeFormat} copy={copy} invalid={error === 'time'} onChange={clock => updateBirth('clock', clock)} />
                    <p className="hint" id="time-hint">{formatDigits(timeFormat === '12h' ? copy.clock12Hint : copy.clockHint)}</p>
                  </div>
                </div>
              </div>

              <div className="form-column">
                <fieldset className="location-fields">
                  <PlaceSearch placeName={birth.place} places={places} onNameChange={value => {
                    setBirth(current => ({ ...current, place: value, latitude: '', longitude: '', timeZone: '' }))
                    setError('')
                  }}
                    onSelect={selectPlace} copy={copy} label={copy.place} />
                  <CoordinatesInput id="coordinates" latitude={birth.latitude} longitude={birth.longitude} copy={copy}
                    invalid={error === 'coordinates'} onChange={coordinates => { setBirth(current => ({ ...current, ...coordinates })); setError('') }} />
                  <details className="disclosure timezone-details">
                    <summary><span>{copy.timeZone} <small>({copy.optional})</small></span></summary>
                    <label className="visually-hidden" htmlFor="timeZone">{copy.timeZone}</label>
                    <input {...field('timeZone')} lang="en" placeholder={suggestedZone || copy.automatic} aria-describedby="time-zone-hint" autoCapitalize="none" spellCheck={false} />
                    <p className="hint" id="time-zone-hint">{copy.timeZoneHint}</p>
                  </details>
                </fieldset>
              </div>

              <div className="form-column">
                <div>
                  <label htmlFor="method">{copy.method}</label>
                  <select id="method" name="method" value={birth.method} onChange={(event) => updateBirth('method', event.target.value)}>
                    <AyanamsaOptions copy={copy} customs={customAyanamsas} />
                  </select>
                </div>
                <details className="disclosure family-fields">
                  <summary><span>{copy.familyDetails} <small>({copy.optional})</small></span></summary>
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
                </details>
                {error && <p role="alert" className="form-error">{error === 'defaultPlace' ? <>{copy.missingDefaultPlace} <a href={withBackLink('#settings', pageHash)}>{copy.settings}</a></>
                  : error === 'timeZone' ? copy.error[error] // The offset is typed with ASCII digits, so the example stays in them.
                  : formatDigits(error === 'time' && timeFormat === '12h' ? copy.clock12Error : copy.error[error])}</p>}
                <button className="button primary" type="submit" disabled={generating}>
                  {generating ? copy.working : copy.generate}
                  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12h18m-7-7 7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </form>
          {visibleReport && <Report key={`${visibleReport.mode}:${visibleReport.birth.instant.toISOString()}`} report={visibleReport}
            language={language} digits={digits} dateFormat={dateFormat} timeFormat={timeFormat} chartStyle={chartStyle} reportRef={reportRef} />}
        </div>
      </AppPage>
      {mobile && <SiteNavigation language={language} active={activeTab} activeIsPage={activeTabIsPage} mobile />}
      <footer className="site-footer">
        <div className="shell footer-content">
          <p><strong>{copy.privacyLocalData}</strong> {copy.privacyLocalCalculations}</p>
          <p className="footer-license">
            <span>© {formatDigits('2026')} {copy.brand}</span>
            <a href={showConventions ? '#calculations' : withBackLink('#calculations', pageHash)} target="_blank" rel="noopener noreferrer"
              aria-current={showConventions ? 'page' : undefined}>{copy.calculationConventions}</a>
            <a href={`${repositoryUrl}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer">{copy.license}</a>
            <a className="footer-github" href={repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label={copy.githubLink}>GitHub</a>
          </p>
        </div>
      </footer>
    </>
  )
}

