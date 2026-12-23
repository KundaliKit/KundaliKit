import { parseArgs } from 'node:util'
import { ayanamsaMethods, defaultAyanamsaMethod } from '../astro/ayanamsa.ts'
import type { Language } from '../shared/language.ts'

const text = (value: string) => ({ type: 'string' as const, value })
const flag = { type: 'boolean' } as const
export const options = {
  help: { ...flag, short: 'h' }, lang: text('en|kn|hi'), compact: flag,
  profile: text('FILE'), 'saved-place': text('NAME'), write: text('FILE|-'),
  lat: text('LAT'), lon: text('LON'), 'time-zone': text('IANA|±HH:MM'),
  date: text('YYYY-MM-DD'), time: text('HH:MM[:SS]'), disambiguation: text('earlier|later'), now: flag,
  ayanamsa: text(ayanamsaMethods.join('|')), 'correction-arcseconds': text('N'),
  name: text('NAME'), place: text('PLACE'), father: text('NAME'), mother: text('NAME'), gotra: text('GOTRA'),
  sex: text('male|female'), pratyantars: flag,
  month: text('YYYY-MM'), year: text('YYYY'), 'visible-only': flag,
  view: text('sky|zodiac|system'), orbits: { ...flag, requires: { view: 'system' } },
  from: text('YYYY-MM'), months: text('1-24'), layers: text('promise,period,transit,vedha,ashtakavarga|none'), drivers: flag,
  at: text('ISO-8601-with-offset'),
  ghati: text('N'), vighati: text('0-59'), vipala: text('0-59'),
} as const

type Option = keyof typeof options
export const common = ['help', 'lang', 'compact'] as const
const coordinates = ['lat', 'lon'] as const
const zone = ['time-zone'] as const
const method = ['ayanamsa', 'correction-arcseconds'] as const
const date = ['date'] as const
const moment = ['date', 'time'] as const
const momentOptions = ['disambiguation', ...zone] as const
const reportOptions = [...momentOptions, ...method, 'place'] as const
const now = ['now'] as const

interface Form {
  required: readonly Option[]
  optional: readonly Option[]
}

const form = (required: readonly Option[], optional: readonly Option[] = []): Form => ({ required, optional })

function locatedForms(...forms: Form[]) {
  return [
    ...forms.map(({ required, optional }) => form([...required, ...coordinates], [...optional, 'profile'])),
    ...forms.flatMap(({ required, optional }) => [
      form([...required, 'profile'], optional),
      form([...required, 'profile', 'saved-place'], optional),
    ]),
  ]
}

export const commands = {
  horoscope: locatedForms(form(moment, [...reportOptions, 'name', 'father', 'mother', 'gotra', 'sex', 'pratyantars'])),
  panchanga: locatedForms(form(moment, reportOptions)),
  'daily-panchanga': locatedForms(form(date, [...zone, ...method]), form(moment, [...momentOptions, ...method]), form(now, [...zone, ...method])),
  calendar: locatedForms(form(['month'], zone)),
  eclipses: locatedForms(form(['year'], [...zone, ...method, 'visible-only'])),
  'vedic-clock': locatedForms(form(date, zone), form(moment, momentOptions), form(now, zone)),
  ghati: locatedForms(form(moment, momentOptions), form(['date', 'ghati'], [...zone, 'vighati', 'vipala']), form(now, zone)),
  sky: locatedForms(form(moment, [...momentOptions, ...method, 'view', 'orbits'])),
  outlook: locatedForms(form([...moment, 'from'], [...momentOptions, ...method, 'months', 'layers', 'drivers', 'at'])),
  timezone: locatedForms(form([], zone), form(moment, momentOptions)),
  profile: [form(['profile']), form(['profile', 'write'])],
  commands: [form([])],
} as const

export type Command = keyof typeof commands
export const isCommand = (value: string): value is Command => Object.hasOwn(commands, value)

export function parseCliArgs(args: string[]) {
  return parseArgs({ args, options, allowPositionals: true, tokens: true })
}

export type CliValues = ReturnType<typeof parseCliArgs>['values']

function flagUsage(name: Option) {
  const option = options[name]
  return 'value' in option ? `--${name} ${option.value}` : `--${name}`
}

export function helpText(command: Command | undefined, language: Language, words: { usage: string; options: string }) {
  const selected = command ? [command] : Object.keys(commands) as Command[]
  const usage = selected.flatMap(name => commands[name]
    .filter(({ required }) => command || name === 'profile' || !required.includes('profile'))
    .map(({ required }) => ['  npm run --silent cli --', name, ...required.map(flagUsage)].join(' ')))
  const used = new Set<Option>(common)
  for (const name of selected) {
    for (const { required, optional } of commands[name]) {
      for (const key of [...required, ...optional]) used.add(key)
    }
  }
  const flags = (Object.keys(options) as Option[]).filter(key => used.has(key)).map(key => {
    if (key === 'time') return '  --time HH:MM[:SS] | "H:MM[:SS] AM" | "H:MM[:SS] PM"'
    if (key === 'help') return '  -h, --help'
    if (key === 'orbits') return '  --orbits (--view system)'
    return `  ${flagUsage(key)}${key === 'ayanamsa' ? ` (${defaultAyanamsaMethod})` : ''}`
  })
  const discovery = {
    en: 'Run “commands” for the JSON catalog of command forms and options.',
    kn: 'ಆಜ್ಞೆಗಳು ಮತ್ತು ಆಯ್ಕೆಗಳ JSON ಪಟ್ಟಿಗಾಗಿ “commands” ಚಲಾಯಿಸಿ.',
    hi: 'कमांड और विकल्पों की JSON सूची के लिए “commands” चलाएँ।',
  }
  const profileUsage = {
    en: 'Use --profile FILE to load saved defaults and --saved-place NAME to select a saved place. In the profile command, --write FILE saves JSON from a file and --write - reads stdin.',
    kn: 'ಉಳಿಸಿದ ಪೂರ್ವನಿಯೋಜಿತಗಳಿಗೆ --profile FILE ಹಾಗೂ ಉಳಿಸಿದ ಸ್ಥಳವನ್ನು ಆರಿಸಲು --saved-place NAME ಬಳಸಿ. Profile ಆಜ್ಞೆಯಲ್ಲಿ --write FILE ಕಡತದಿಂದ JSON ಉಳಿಸುತ್ತದೆ ಮತ್ತು --write - stdin ನಿಂದ ಓದುತ್ತದೆ.',
    hi: 'सहेजी गई सेटिंग के लिए --profile FILE दें और सहेजा गया स्थान चुनने के लिए --saved-place NAME दें। profile कमांड में --write FILE फ़ाइल से JSON सहेजता है और --write - stdin से पढ़ता है।',
  }
  const notes = used.has('profile') ? [profileUsage[language], discovery[language]] : [discovery[language]]
  return `${[words.usage, ...usage, '', words.options, ...flags, '', ...notes].join('\n')}\n`
}

export function commandCatalog() {
  return { mode: 'commands', schemaVersion: 1, commonOptions: common, commands, options }
}
