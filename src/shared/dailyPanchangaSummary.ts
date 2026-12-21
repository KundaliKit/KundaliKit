import type { calculatePanchangaMoment } from '../astro/panchanga-moment.ts'
import { birthPanchangaWords } from './birthPanchangaLanguage.ts'
import { terms, type Language } from './language.ts'

export type DailyPanchangaRowId = 'kali' | 'shaka' | 'samvatsara' | 'ayana' | 'ritu' | 'masa' | 'paksha'
  | 'tithi' | 'vara' | 'nakshatra' | 'yoga' | 'karana'

export interface DailyPanchangaRow {
  id: DailyPanchangaRowId
  label: string
  value: string
}

export const dailyPanchangaWords = {
  en: {
    labels: {
      kali: 'Kaliyugabda', shaka: 'Shalivahana Shaka', samvatsara: 'Samvatsara', ayana: 'Ayana', ritu: 'Ritu', masa: 'Masa',
      paksha: 'Paksha', tithi: 'Tithi', vara: 'Vara', nakshatra: 'Nakshatra', yoga: 'Yoga', karana: 'Karana',
    },
    pakshas: ['Shukla', 'Krishna'],
    ayanas: ['Uttarayana', 'Dakshinayana'],
    ritus: ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'],
  },
  hi: {
    labels: {
      kali: 'कलियुगाब्द', shaka: 'शालिवाहन शक', samvatsara: 'संवत्सर', ayana: 'अयन', ritu: 'ऋतु', masa: 'मास',
      paksha: 'पक्ष', tithi: 'तिथि', vara: 'वार', nakshatra: 'नक्षत्र', yoga: 'योग', karana: 'करण',
    },
    pakshas: ['शुक्ल', 'कृष्ण'],
    ayanas: ['उत्तरायण', 'दक्षिणायन'],
    ritus: ['वसंत', 'ग्रीष्म', 'वर्षा', 'शरद', 'हेमंत', 'शिशिर'],
  },
  kn: {
    labels: {
      kali: 'ಕಲಿಯುಗಾಬ್ದ', shaka: 'ಶಾಲಿವಾಹನ ಶಕೆ', samvatsara: 'ಸಂವತ್ಸರ', ayana: 'ಅಯನ', ritu: 'ಋತು', masa: 'ಮಾಸ',
      paksha: 'ಪಕ್ಷ', tithi: 'ತಿಥಿ', vara: 'ವಾರ', nakshatra: 'ನಕ್ಷತ್ರ', yoga: 'ಯೋಗ', karana: 'ಕರಣ',
    },
    pakshas: ['ಶುಕ್ಲ', 'ಕೃಷ್ಣ'],
    ayanas: ['ಉತ್ತರಾಯಣ', 'ದಕ್ಷಿಣಾಯನ'],
    ritus: ['ವಸಂತ', 'ಗ್ರೀಷ್ಮ', 'ವರ್ಷ', 'ಶರದ್', 'ಹೇಮಂತ', 'ಶಿಶಿರ'],
  },
} as const satisfies Record<Language, unknown>

type Moment = Pick<ReturnType<typeof calculatePanchangaMoment>, 'phase' | 'lunarCalendar' | 'ayana' | 'ritu'>

/** The twelve facts of a traditional daily Panchanga, in the order it is customarily recited. */
export function dailyPanchangaRows(moment: Moment, language: Language, weekdayName: string,
  formatNumber: (value: number) => string): DailyPanchangaRow[] {
  const copy = dailyPanchangaWords[language]
  const lunar = terms[language]
  const birth = birthPanchangaWords[language]
  const { phase, lunarCalendar } = moment
  const month = `${lunarCalendar.kind === 'regular' ? '' : `${birth[lunarCalendar.kind]} `}${birth.months[lunarCalendar.month]}`
  const values: Record<DailyPanchangaRowId, string> = {
    kali: formatNumber(lunarCalendar.kaliYear),
    shaka: formatNumber(lunarCalendar.shakaYear),
    samvatsara: birth.years[lunarCalendar.year],
    ayana: copy.ayanas[moment.ayana],
    ritu: copy.ritus[moment.ritu],
    masa: month,
    paksha: copy.pakshas[phase.paksha],
    tithi: lunar.tithis[phase.tithi === 29 ? 15 : phase.tithi % 15],
    vara: weekdayName,
    nakshatra: lunar.nakshatras[phase.nakshatra],
    yoga: lunar.yogas[phase.yoga],
    karana: lunar.karanas[phase.karana],
  }
  return (Object.keys(values) as DailyPanchangaRowId[]).map(id => ({ id, label: copy.labels[id], value: values[id] }))
}
