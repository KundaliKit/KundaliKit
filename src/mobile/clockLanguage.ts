import type { ChoghadiyaKind, SegmentTone } from '../astro/day-segments.ts'
import type { Language } from '../shared/language.ts'

interface ClockCopy {
  ishtaKaal: string
  dayLength: string
  nightLength: string
  muhurta: string
  choghadiya: string
  day: string
  night: string
  length: string
  dial: string
  centerLabel: string
  periods: string
  tones: Record<SegmentTone, string>
  /** The thirty muhurtas: fifteen of the day, then fifteen of the night. */
  muhurtas: string[]
  choghadiyas: Record<ChoghadiyaKind, string>
}

export const clockMessages: Record<Language, ClockCopy> = {
  en: {
    ishtaKaal: 'Since geometric sunrise (Ishta Kaal)', dayLength: 'Dinamana', nightLength: 'Ratrimana',
    muhurta: 'Muhurta', choghadiya: 'Choghadiya', day: 'Day', night: 'Night', length: 'Length',
    dial: 'Vedic clock. Choose a segment for its details.', centerLabel: 'Ghati : Vighati', periods: 'Daily periods',
    tones: { good: 'Good', neutral: 'Neutral', avoid: 'Avoid', best: 'Best' },
    muhurtas: ['Rudra', 'Ahi', 'Mitra', 'Pitri', 'Vasu', 'Vara', 'Vishvedeva', 'Abhijit', 'Satamukhi', 'Puruhuta', 'Vahini', 'Naktanakara', 'Varuna', 'Aryaman', 'Bhaga',
      'Girisha', 'Ajapada', 'Ahirbudhnya', 'Pushya', 'Ashwini', 'Yama', 'Agni', 'Vidhatru', 'Chanda', 'Aditi', 'Jiva', 'Vishnu', 'Dyumadgadyuti', 'Brahma', 'Samudra'],
    choghadiyas: { udveg: 'Udveg', amrit: 'Amrit', rog: 'Rog', labh: 'Labh', shubh: 'Shubh', chal: 'Chal', kaal: 'Kaal' },
  },
  hi: {
    ishtaKaal: 'ज्यामितीय सूर्योदय से (इष्टकाल)', dayLength: 'दिनमान', nightLength: 'रात्रिमान',
    muhurta: 'मुहूर्त', choghadiya: 'चौघड़िया', day: 'दिन', night: 'रात', length: 'अवधि',
    dial: 'वैदिक घड़ी। विवरण के लिए कोई खंड चुनें।', centerLabel: 'घटी : विघटी', periods: 'दैनिक काल',
    tones: { good: 'शुभ', neutral: 'सामान्य', avoid: 'अशुभ', best: 'सर्वोत्तम' },
    muhurtas: ['रुद्र', 'अहि', 'मित्र', 'पितृ', 'वसु', 'वर', 'विश्वेदेव', 'अभिजित', 'सतमुखी', 'पुरुहूत', 'वाहिनी', 'नक्तनकर', 'वरुण', 'अर्यमा', 'भग',
      'गिरीश', 'अजपाद', 'अहिर्बुध्न्य', 'पुष्य', 'अश्विनी', 'यम', 'अग्नि', 'विधातृ', 'चण्ड', 'अदिति', 'जीव', 'विष्णु', 'द्युमद्गद्युति', 'ब्रह्म', 'समुद्र'],
    choghadiyas: { udveg: 'उद्वेग', amrit: 'अमृत', rog: 'रोग', labh: 'लाभ', shubh: 'शुभ', chal: 'चल', kaal: 'काल' },
  },
  kn: {
    ishtaKaal: 'ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಿಂದ (ಇಷ್ಟಕಾಲ)', dayLength: 'ದಿನಮಾನ', nightLength: 'ರಾತ್ರಿಮಾನ',
    muhurta: 'ಮುಹೂರ್ತ', choghadiya: 'ಚೌಘಡಿಯ', day: 'ಹಗಲು', night: 'ರಾತ್ರಿ', length: 'ಅವಧಿ',
    dial: 'ವೈದಿಕ ಗಡಿಯಾರ. ವಿವರಕ್ಕಾಗಿ ಒಂದು ಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.', centerLabel: 'ಘಟಿ : ವಿಘಟಿ', periods: 'ದೈನಂದಿನ ಕಾಲ',
    tones: { good: 'ಶುಭ', neutral: 'ಸಾಮಾನ್ಯ', avoid: 'ಅಶುಭ', best: 'ಅತ್ಯುತ್ತಮ' },
    muhurtas: ['ರುದ್ರ', 'ಅಹಿ', 'ಮಿತ್ರ', 'ಪಿತೃ', 'ವಸು', 'ವರ', 'ವಿಶ್ವೇದೇವ', 'ಅಭಿಜಿತ್', 'ಸತಮುಖಿ', 'ಪುರುಹೂತ', 'ವಾಹಿನಿ', 'ನಕ್ತನಕರ', 'ವರುಣ', 'ಅರ್ಯಮ', 'ಭಗ',
      'ಗಿರೀಶ', 'ಅಜಪಾದ', 'ಅಹಿರ್ಬುಧ್ನ್ಯ', 'ಪುಷ್ಯ', 'ಅಶ್ವಿನಿ', 'ಯಮ', 'ಅಗ್ನಿ', 'ವಿಧಾತೃ', 'ಚಂಡ', 'ಅದಿತಿ', 'ಜೀವ', 'ವಿಷ್ಣು', 'ದ್ಯುಮದ್ಗದ್ಯುತಿ', 'ಬ್ರಹ್ಮ', 'ಸಮುದ್ರ'],
    choghadiyas: { udveg: 'ಉದ್ವೇಗ', amrit: 'ಅಮೃತ', rog: 'ರೋಗ', labh: 'ಲಾಭ', shubh: 'ಶುಭ', chal: 'ಚಲ', kaal: 'ಕಾಲ' },
  },
}
