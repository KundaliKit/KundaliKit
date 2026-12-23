import { Temporal } from '@js-temporal/polyfill'
import { defaultAyanamsaMethod, isAyanamsaCorrection, isAyanamsaMethod, type AyanamsaSelection } from './astro/ayanamsa.ts'
import { BirthInputError, maxBirthYear, minBirthYear, readCoordinates, resolveBirth, resolveTimeZone, type BirthInput } from './astro/birth.ts'
import { calculatePratyantars } from './astro/dasha.ts'
import { calculateEclipses, eclipseContactSunrises, isObservable, lunarEclipseDetails } from './astro/eclipses.ts'
import { splitVedicTime } from './astro/ghati-time.ts'
import { chartPositions, generateHoroscope, type HoroscopeInput } from './astro/horoscope.ts'
import { calculatePanchangaMonth } from './astro/panchanga-calendar.ts'
import { commandCatalog, commands, common, helpText, isCommand, parseCliArgs, type CliValues } from './cli/options.ts'
import { readProfile, selectPlace, writeProfile, type CliProfile } from './cli/profile.ts'
import { clockInputTime } from './shared/clockTime.ts'
import { asciiDigits } from './shared/digits.ts'
import { languages, messages } from './shared/language.ts'

const copy = {
  en: { usage: 'Usage', options: 'Options', required: 'Required option', invalid: 'Invalid value for', seeHelp: 'Use --help for usage.',
    incompatible: 'These options cannot be used together. Use --help for valid combinations.',
    time: 'Enter a local time such as 13:30 or "1:30 PM".' },
  kn: { usage: 'ಬಳಕೆ', options: 'ಆಯ್ಕೆಗಳು', required: 'ಅಗತ್ಯ ಆಯ್ಕೆ', invalid: 'ಅಮಾನ್ಯ ಆಯ್ಕೆ ಮೌಲ್ಯ', seeHelp: 'ಬಳಕೆಯ ವಿವರಗಳಿಗೆ --help ಬಳಸಿ.',
    incompatible: 'ಈ ಆಯ್ಕೆಗಳನ್ನು ಒಟ್ಟಿಗೆ ಬಳಸಲಾಗುವುದಿಲ್ಲ. ಹೊಂದುವ ಆಯ್ಕೆಗಳಿಗೆ --help ಬಳಸಿ.',
    time: '13:30 ಅಥವಾ "1:30 PM" ನಂತಹ ಸ್ಥಳೀಯ ಸಮಯವನ್ನು ನಮೂದಿಸಿ.' },
  hi: { usage: 'उपयोग', options: 'विकल्प', required: 'ज़रूरी विकल्प', invalid: 'विकल्प का अमान्य मान', seeHelp: 'उपयोग की जानकारी के लिए --help चलाएँ।',
    incompatible: 'इन विकल्पों का एक साथ उपयोग नहीं किया जा सकता। मान्य विकल्पों के लिए --help चलाएँ।',
    time: '13:30 या "1:30 PM" जैसा स्थानीय समय दर्ज करें।' },
}

function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?$/i.exec(asciiDigits(value))
  if (!match) throw new BirthInputError('time')
  const [, hour, minute, second = '', suffix] = match
  return clockInputTime({ hour, minute, second, period: suffix?.toLowerCase() === 'pm' ? 'pm' : 'am' }, suffix ? '12h' : '24h')
}

function readMethod(values: CliValues, profile: CliProfile | undefined, invalid: (option: string) => never): AyanamsaSelection {
  const base = values.ayanamsa ?? profile?.ayanamsa ?? defaultAyanamsaMethod
  if (!isAyanamsaMethod(base)) invalid('ayanamsa')
  const correction = values['correction-arcseconds']
  if (correction !== undefined && (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(correction) || !isAyanamsaCorrection(Number(correction)))) {
    invalid('correction-arcseconds')
  }
  const correctionArcseconds = correction === undefined
    ? (values.ayanamsa === undefined ? profile?.correctionArcseconds : undefined)
    : Number(correction)
  if (correctionArcseconds === undefined) return base
  return { id: 'custom', name: 'custom', base, correctionArcseconds }
}

async function run(args: string[]) {
  // Accept separate negative numbers, including UTC offsets, as option values.
  const normalized: string[] = []
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    const next = args[index + 1]
    if (/^--(lat|lon|time-zone|correction-arcseconds)$/.test(arg) && /^-[\d.]/.test(next ?? '')) {
      normalized.push(`${arg}=${next}`)
      index += 1
    } else {
      normalized.push(arg)
    }
  }
  const langIndex = normalized.indexOf('--lang')
  const langArgument = normalized.find(arg => arg.startsWith('--lang='))
    ?.slice('--lang='.length) ?? (langIndex < 0 ? undefined : normalized[langIndex + 1])
  let language = languages.find(([id]) => id === langArgument)?.[0] ?? 'en'
  function invalid(option: string): never {
    throw new Error(`${copy[language].invalid} --${option}`)
  }

  try {
    const { values, positionals: [command, ...extra], tokens } = parseCliArgs(normalized)
    if (values.lang !== undefined && values.lang !== language) invalid('lang')
    if (extra.length || (command !== undefined && !isCommand(command))) {
      throw new Error(copy[language].seeHelp)
    }
    if (values.help || !command) {
      if (!values.lang && values.profile?.trim() && values.write === undefined) {
        const helpProfile = await readProfile(values.profile, language).catch(() => undefined)
        language = helpProfile?.language ?? language
      }
      process.stdout.write(helpText(command, language, copy[language]))
      return
    }

    const supplied = tokens.flatMap(token => token.kind === 'option' && !common.some(name => name === token.name) ? [token.name] : [])
    const forms = commands[command].map(({ required, optional }) => ({ required, allowed: new Set<string>([...required, ...optional]) }))
    for (const name of supplied) {
      if (!forms.some(form => form.allowed.has(name))) invalid(name)
    }
    const compatible = forms.filter(form => supplied.every(name => form.allowed.has(name)))
    const form = compatible.find(form => form.required.every(name => supplied.includes(name))) ?? compatible[0]
    if (!form) throw new Error(copy[language].incompatible)
    function required(option: keyof typeof values) {
      const value = values[option]
      if (typeof value !== 'string' || !value.trim()) throw new Error(`${copy[language].required} --${option}`)
      return value
    }
    const profile = values.profile !== undefined && values.write === undefined ? await readProfile(required('profile'), language) : undefined
    if (values.lang === undefined) language = profile?.language ?? language
    for (const name of form.required) {
      if (values[name] !== true) required(name)
    }
    const write = (data: unknown) => process.stdout.write(`${JSON.stringify(data, null, values.compact ? undefined : 2)}\n`)
    if (command === 'commands') {
      write(commandCatalog())
      return
    }
    if (command === 'profile') {
      write(values.write === undefined ? profile : await writeProfile(required('profile'), values.write, language))
      return
    }

    const savedPlace = profile && values.lat === undefined ? selectPlace(profile, values['saved-place'], language) : undefined
    const point = readCoordinates(savedPlace?.latitude ?? required('lat'), savedPlace?.longitude ?? required('lon'))
    const timeZone = values['time-zone'] ?? (savedPlace?.timeZone?.trim() || undefined)
    const locationAt = () => ({ ...point, timeZone: resolveTimeZone(point, timeZone) })
    const choice = values.disambiguation
    const disambiguation = choice === undefined || choice === 'earlier' || choice === 'later' ? choice : invalid('disambiguation')
    const selection: Partial<Pick<BirthInput, 'date' | 'time' | 'disambiguation'>> = {
      date: values.date, time: values.time === undefined ? undefined : parseTime(values.time), disambiguation,
    }

    if (command === 'calendar') {
      const input = required('month')
      const year = Number(input.slice(0, 4))
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input) || year < minBirthYear || year > maxBirthYear) invalid('month')
      const month = Temporal.PlainYearMonth.from(input)
      const location = locationAt()
      write({ mode: command, month: month.toString(), location, days: calculatePanchangaMonth(month, location) })
      return
    }

    if (command === 'timezone') {
      const location = locationAt()
      const suggestedTimeZone = resolveTimeZone(point)
      const moment = selection.time === undefined ? null : resolveBirth({
        ...location, date: required('date'), time: selection.time, disambiguation,
      })
      write({ mode: command, location, suggestedTimeZone, moment })
      return
    }

    const method = readMethod(values, profile, invalid)
    if (command === 'daily-panchanga' || command === 'vedic-clock' || command === 'ghati') {
      const location = locationAt()
      const tools = await import('./cli/time-tools.ts')
      if (command === 'daily-panchanga') write(tools.dailyPanchanga(selection, location, method))
      else if (command === 'vedic-clock') write(tools.vedicClock(selection, location))
      else if (values.ghati === undefined) write(tools.clockToGhati(selection, location, language))
      else write(tools.ghatiToClock(required('date'), {
        ghati: values.ghati, vighati: values.vighati ?? '0', vipala: values.vipala ?? '0',
      }, location, language))
      return
    }

    if (command === 'eclipses') {
      const input = required('year')
      const year = Number(input)
      if (!/^\d{4}$/.test(input) || year < minBirthYear || year > maxBirthYear) invalid('year')
      const location = locationAt()
      const iso = (time: number) => new Date(time).toISOString()
      const all = calculateEclipses(year, location, method)
      const eclipses = (values['visible-only'] ? all.filter(isObservable) : all).map(eclipse => {
        const sunrises = eclipseContactSunrises(eclipse.contacts, location)
        return {
          ...eclipse, peak: iso(eclipse.peak), lunarDetails: lunarEclipseDetails(eclipse, sunrises, method),
          contacts: eclipse.contacts.map((contact, index) => {
            const geometricSunrise = sunrises[index]
            return {
              ...contact, time: iso(contact.time), geometricSunrise,
              ghatiReading: geometricSunrise ? splitVedicTime(contact.time - geometricSunrise.getTime()) : null,
            }
          }),
        }
      })
      write({ mode: command, year, location, eclipses })
      return
    }

    const input: BirthInput = { ...point, timeZone, date: required('date'), time: selection.time ?? parseTime(required('time')), disambiguation }
    if (command === 'sky') {
      const view = values.view ?? 'sky'
      if (view !== 'sky' && view !== 'zodiac' && view !== 'system') invalid('view')
      if (values.orbits && view !== 'system') invalid('orbits')
      write(await skyData(input, method, view, values.orbits))
      return
    }
    if (command === 'outlook') {
      const from = required('from')
      const year = Number(from.slice(0, 4))
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(from) || year < minBirthYear || year > maxBirthYear) invalid('from')
      const count = Number(values.months ?? 12)
      if (!Number.isInteger(count) || count < 1 || count > 24) invalid('months')
      const last = Temporal.PlainYearMonth.from(from).add({ months: count - 1 })
      if (last.year > maxBirthYear) invalid('months')
      const report = generateHoroscope({ ...input, method }, 'horoscope')
      if (from < input.date.slice(0, 7)) invalid('from')
      const { allLayers, calculateOutlook, sampleSky, drivers, lifeAreas, transitFrame } = await import('./astro/outlook.ts')
      const options = { ...allLayers }
      if (values.layers !== undefined) {
        const names = Object.keys(allLayers) as (keyof typeof allLayers)[]
        const requested = values.layers === 'none' ? [] : values.layers.split(',').map(name => name.trim())
        if (requested.some(name => !Object.hasOwn(allLayers, name))) invalid('layers')
        for (const name of names) options[name] = requested.includes(name)
      }
      const sky = sampleSky(Temporal.PlainYearMonth.from(from), count, report.birth.timeZone, method)
      let frame
      if (values.at !== undefined) {
        let instant
        try {
          instant = new Date(Temporal.Instant.from(values.at).epochMilliseconds)
        } catch {
          return invalid('at')
        }
        if (instant < sky[0].start || instant >= sky.at(-1)!.end) invalid('at')
        frame = transitFrame(report, instant)
      }
      const outlook = calculateOutlook(report, sky, options)
      const explanation = values.drivers ? outlook.months.map(month => ({
        month: month.key, overall: drivers(outlook.natal, month, undefined, options),
        areas: Object.fromEntries(lifeAreas.map(area => [area, drivers(outlook.natal, month, area, options)])),
      })) : undefined
      write({ mode: command, from, birth: report.birth, ...outlook, frame,
        options: values.layers !== undefined || values.drivers ? options : undefined, drivers: explanation })
      return
    }
    const { name, place, father, mother, gotra, sex: sexInput } = values
    const sex = sexInput === undefined || sexInput === 'male' || sexInput === 'female' ? sexInput : invalid('sex')
    const reportInput: HoroscopeInput = { ...input, method, name, place: place ?? savedPlace?.place, father, mother, gotra, sex }
    if (command === 'panchanga') {
      write(generateHoroscope(reportInput, command))
      return
    }
    const report = generateHoroscope(reportInput, command)
    if (!values.pratyantars) {
      write(report)
      return
    }
    const dashas = report.dashas.map(dasha => ({
      ...dasha, subperiods: dasha.subperiods.map(bhukti => ({ ...bhukti, pratyantars: calculatePratyantars(dasha.lord, bhukti) })),
    }))
    write({ ...report, dashas })
  } catch (error) {
    const words = copy[language]
    const localized = messages[language]
    const message = error instanceof BirthInputError ? (error.code === 'time' ? words.time : localized.error[error.code])
      : error instanceof Error ? error.message : localized.error.calculation
    process.stderr.write(`kundali-kit: ${message}\n`)
    process.exitCode = 1
  }
}

async function skyData(
  input: BirthInput,
  method: AyanamsaSelection,
  view: 'sky' | 'zodiac' | 'system',
  includeOrbits?: boolean,
) {
  const birth = resolveBirth(input)
  const { localSky, orbitPaths, solarPositions } = await import('./astro/sky.ts')
  const data = view === 'sky' ? localSky(birth.instant, birth)
    : view === 'zodiac' ? chartPositions(birth.instant, birth, method)
      : solarPositions(birth.instant).map(({ id, point: { x, y, z }, distance }) => ({ id, x, y, z, distance }))
  const orbits = includeOrbits ? orbitPaths(new Date(Date.UTC(birth.instant.getUTCFullYear(), 6, 1)))
    .map(({ id, points }) => ({ id, points: points.map(({ x, y, z }) => ({ x, y, z })) })) : undefined
  return { mode: 'sky', view, birth, data, orbits }
}

await run(process.argv.slice(2))
