import { parseArgs } from 'node:util'
import { Temporal } from '@js-temporal/polyfill'
import { ayanamsaMethods, defaultAyanamsaMethod, isAyanamsaMethod, type AyanamsaSelection } from './astro/ayanamsa.ts'
import { BirthInputError, maxBirthYear, minBirthYear, readCoordinates, resolveBirth, resolveTimeZone, type BirthInput } from './astro/birth.ts'
import { calculateEclipses } from './astro/eclipses.ts'
import { chartPositions, generateHoroscope } from './astro/horoscope.ts'
import { calculatePanchangaMonth } from './astro/panchanga-calendar.ts'
import { clockInputTime } from './shared/clockTime.ts'
import { asciiDigits } from './shared/digits.ts'
import { languages, messages } from './shared/language.ts'

const textOption = { type: 'string' } as const
const commonOptions = { help: { type: 'boolean', short: 'h' }, lang: textOption } as const
const locationOptions = { lat: textOption, lon: textOption, 'time-zone': textOption }
const momentOptions = { date: textOption, time: textOption, disambiguation: textOption }
const methodOptions = { ayanamsa: textOption, 'correction-arcseconds': textOption }
const commandOptions = {
  horoscope: { ...locationOptions, ...momentOptions, ...methodOptions, name: textOption, place: textOption },
  panchanga: { ...locationOptions, ...momentOptions, ...methodOptions, place: textOption },
  calendar: { ...locationOptions, month: textOption },
  eclipses: { ...locationOptions, ...methodOptions, year: textOption },
  sky: { ...locationOptions, ...momentOptions, ...methodOptions, view: textOption },
  outlook: { ...locationOptions, ...momentOptions, ...methodOptions, from: textOption, months: textOption },
}
type Command = keyof typeof commandOptions
const isCommand = (value: string): value is Command => Object.hasOwn(commandOptions, value)

const copy = {
  en: { usage: 'Usage', options: 'Options', required: 'Required option', invalid: 'Invalid value for', seeHelp: 'Use --help for usage.',
    time: 'Enter a local time such as 13:30 or "1:30 PM".' },
  kn: { usage: 'ಬಳಕೆ', options: 'ಆಯ್ಕೆಗಳು', required: 'ಅಗತ್ಯ ಆಯ್ಕೆ', invalid: 'ಅಮಾನ್ಯ ಆಯ್ಕೆ ಮೌಲ್ಯ', seeHelp: 'ಬಳಕೆಯ ವಿವರಗಳಿಗೆ --help ಬಳಸಿ.',
    time: '13:30 ಅಥವಾ "1:30 PM" ನಂತಹ ಸ್ಥಳೀಯ ಸಮಯವನ್ನು ನಮೂದಿಸಿ.' },
  hi: { usage: 'उपयोग', options: 'विकल्प', required: 'ज़रूरी विकल्प', invalid: 'विकल्प का अमान्य मान', seeHelp: 'उपयोग की जानकारी के लिए --help चलाएँ।',
    time: '13:30 या "1:30 PM" जैसा स्थानीय समय दर्ज करें।' },
}

function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?$/i.exec(asciiDigits(value))
  if (!match) throw new BirthInputError('time')
  const [, hour, minute, second = '', suffix] = match
  return clockInputTime({ hour, minute, second, period: suffix?.toLowerCase() === 'pm' ? 'pm' : 'am' }, suffix ? '12h' : '24h')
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
  const language = languages.find(([id]) => id === langArgument)?.[0] ?? 'en'
  const words = copy[language]
  const localized = messages[language]
  const options = { ...commonOptions, ...commandOptions.horoscope, ...commandOptions.calendar, ...commandOptions.eclipses, ...commandOptions.sky, ...commandOptions.outlook }

  function invalid(option: string): never {
    throw new Error(`${words.invalid} --${option}`)
  }

  try {
    const { values, positionals: [command, ...extra], tokens } = parseArgs({
      args: normalized, options, allowPositionals: true, tokens: true,
    })
    const location = '--lat LAT --lon LON'
    const moment = '--date YYYY-MM-DD --time HH:MM[:SS]'
    if (values.lang !== undefined && values.lang !== language) invalid('lang')
    if (extra.length || (command !== undefined && !isCommand(command))) {
      throw new Error(words.seeHelp)
    }
    if (values.help || !command) {
      process.stdout.write(`${words.usage}
  npm run --silent cli -- horoscope ${moment} ${location}
  npm run --silent cli -- panchanga ${moment} ${location}
  npm run --silent cli -- calendar --month YYYY-MM ${location}
  npm run --silent cli -- eclipses --year YYYY ${location}
  npm run --silent cli -- sky ${moment} ${location}
  npm run --silent cli -- outlook ${moment} ${location} --from YYYY-MM

${words.options}
  --time HH:MM[:SS] | "H:MM[:SS] AM" | "H:MM[:SS] PM"
  --time-zone IANA|±HH:MM
  --disambiguation earlier|later
  --ayanamsa ${ayanamsaMethods.join('|')} (${defaultAyanamsaMethod})
  --correction-arcseconds N
  --name NAME
  --place PLACE
  --view sky|zodiac|system (sky)
  --year YYYY (eclipses)
  --from YYYY-MM, --months 1-24 (outlook)
  --lang en|kn|hi
  -h, --help
`)
      return
    }

    const allowed = commandOptions[command]
    for (const token of tokens) {
      if (token.kind === 'option' && !Object.hasOwn(commonOptions, token.name) && !Object.hasOwn(allowed, token.name)) {
        invalid(token.name)
      }
    }
    function required(option: keyof typeof values) {
      const value = values[option]
      if (typeof value !== 'string' || !value.trim()) throw new Error(`${words.required} --${option}`)
      return value
    }

    const point = readCoordinates(required('lat'), required('lon'))
    const timeZone = values['time-zone']
    if (command === 'calendar') {
      const input = required('month')
      const year = Number(input.slice(0, 4))
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input) || year < minBirthYear || year > maxBirthYear) invalid('month')
      const month = Temporal.PlainYearMonth.from(input)
      const location = { ...point, timeZone: resolveTimeZone(point, timeZone) }
      writeJson({ mode: command, month: month.toString(), location, days: calculatePanchangaMonth(month, location) })
      return
    }

    const base = values.ayanamsa ?? defaultAyanamsaMethod
    if (!isAyanamsaMethod(base)) invalid('ayanamsa')
    const correction = values['correction-arcseconds']
    const correctionArcseconds = Number(correction)
    if (correction !== undefined && (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(correction) ||
        !Number.isFinite(correctionArcseconds) || Math.abs(correctionArcseconds) >= 360 * 3600)) {
      invalid('correction-arcseconds')
    }
    const method = correction === undefined ? base : { id: 'custom', name: 'custom', base, correctionArcseconds }

    if (command === 'eclipses') {
      const input = required('year')
      const year = Number(input)
      if (!/^\d{4}$/.test(input) || year < minBirthYear || year > maxBirthYear) invalid('year')
      const location = { ...point, timeZone: resolveTimeZone(point, timeZone) }
      const iso = (time: number) => new Date(time).toISOString()
      const eclipses = calculateEclipses(year, location, method).map(eclipse => ({
        ...eclipse, peak: iso(eclipse.peak), contacts: eclipse.contacts.map(contact => ({ ...contact, time: iso(contact.time) })),
      }))
      writeJson({ mode: command, year, location, eclipses })
      return
    }

    const disambiguation = values.disambiguation
    if (disambiguation !== undefined && disambiguation !== 'earlier' && disambiguation !== 'later') invalid('disambiguation')
    const input: BirthInput = { ...point, timeZone, date: required('date'), time: parseTime(required('time')), disambiguation }
    if (command === 'sky') {
      const view = values.view ?? 'sky'
      if (view !== 'sky' && view !== 'zodiac' && view !== 'system') invalid('view')
      await writeSky(input, method, view)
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
      const { calculateOutlook, sampleSky } = await import('./astro/outlook.ts')
      const sky = sampleSky(Temporal.PlainYearMonth.from(from), count, report.birth.timeZone, method)
      writeJson({ mode: command, from, birth: report.birth, ...calculateOutlook(report, sky) })
      return
    }
    writeJson(generateHoroscope({ ...input, method, name: values.name, place: values.place }, command))
  } catch (error) {
    const message = error instanceof BirthInputError ? (error.code === 'time' ? words.time : localized.error[error.code])
      : error instanceof Error ? error.message : localized.error.calculation
    process.stderr.write(`kundali-kit: ${message}\n`)
    process.exitCode = 1
  }
}

async function writeSky(
  input: BirthInput,
  method: AyanamsaSelection,
  view: 'sky' | 'zodiac' | 'system',
) {
  const birth = resolveBirth(input)
  const { localSky, solarPositions } = await import('./astro/sky.ts')
  const data = view === 'sky' ? localSky(birth.instant, birth)
    : view === 'zodiac' ? chartPositions(birth.instant, birth, method)
      : solarPositions(birth.instant).map(({ id, point: { x, y, z }, distance }) => ({ id, x, y, z, distance }))
  writeJson({ mode: 'sky', view, birth, data })
}

function writeJson(value: unknown) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`)
}

await run(process.argv.slice(2))
