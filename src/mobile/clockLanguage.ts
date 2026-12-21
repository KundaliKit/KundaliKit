import type { SegmentTone } from '../astro/day-segments.ts'
import type { Language } from '../shared/language.ts'

interface ClockCopy {
  ishtaKaal: string
  dayOverview: string
  dayNote: string
  dayLength: string
  nightLength: string
  muhurta: string
  day: string
  night: string
  length: string
  dial: string
  centerLabel: string
  /** The civil clock reading, and the hours since geometric sunrise, to set beside the Ishta Kaal. */
  standardTime: string
  sinceSunrise: (duration: string, sunrise: string) => string
  /** Explains the outer ghati scale and the inner ring; the numbers arrive already written in the chosen digits. */
  scaleNote: (...marks: string[]) => string
  ringNote: Record<'muhurta' | 'hora', (...counts: string[]) => string>
  /** Which sunrise and sunset the labels and the ring follow in each mode. */
  horizonNote: Record<'muhurta' | 'hora', string>
  periods: string
  tones: Record<SegmentTone, string>
  /** The thirty muhurtas: fifteen of the day, then fifteen of the night. */
  muhurtas: string[]
}

export const clockMessages: Record<Language, ClockCopy> = {
  en: {
    ishtaKaal: 'Since geometric sunrise (Ishta Kaal)', dayOverview: 'Day overview',
    dayNote: 'The live Ishta Kaal and the hand show only for today. Choose a segment to see its times.', dayLength: 'Dinamana', nightLength: 'Ratrimana',
    muhurta: 'Muhurta', day: 'Day', night: 'Night', length: 'Length',
    dial: 'Vedic clock. Choose a segment for its details.', centerLabel: 'Ghati : Vighati', periods: 'Daily periods',
    standardTime: 'Standard time', sinceSunrise: (duration, sunrise) => `${duration} since sunrise at ${sunrise}`,
    scaleNote: (zero, five, ten, sixty) => `Outer scale: ghatis since geometric sunrise, ${zero} to ${sixty} (${zero}, ${five}, ${ten} …).`,
    ringNote: {
      muhurta: (one, fifteen) => `Inner ring: the muhurtas, numbered ${one}–${fifteen} for the day and again ${one}–${fifteen} for the night.`,
      hora: count => `Inner ring: the ${count} horas, marked by planet.`,
    },
    horizonNote: {
      muhurta: 'Sunrise and sunset are apparent (the Sun’s upper edge, with refraction), and the ring runs between apparent sunrises. Ghatis in the list below count from apparent sunrise.',
      hora: 'Sunrise and sunset are geometric (the Sun’s centre on the horizon), and the ring runs between geometric sunrises. The daily-period arcs always follow the apparent day. In the list below, hora ghatis count from geometric sunrise and daily-period ghatis from apparent sunrise.',
    },
    tones: { neutral: 'Neutral', best: 'Best' },
    muhurtas: ['Rudra', 'Ahi', 'Mitra', 'Pitri', 'Vasu', 'Vara', 'Vishvedeva', 'Abhijit', 'Satamukhi', 'Puruhuta', 'Vahini', 'Naktanakara', 'Varuna', 'Aryaman', 'Bhaga',
      'Girisha', 'Ajapada', 'Ahirbudhnya', 'Pushya', 'Ashwini', 'Yama', 'Agni', 'Vidhatru', 'Chanda', 'Aditi', 'Jiva', 'Vishnu', 'Dyumadgadyuti', 'Brahma', 'Samudra'],
  },
  hi: {
    ishtaKaal: 'ज्यामितीय सूर्योदय से (इष्टकाल)', dayOverview: 'दिन का अवलोकन',
    dayNote: 'लाइव इष्टकाल और सुई केवल आज के लिए दिखते हैं। समय देखने के लिए कोई खंड चुनें।', dayLength: 'दिनमान', nightLength: 'रात्रिमान',
    muhurta: 'मुहूर्त', day: 'दिन', night: 'रात', length: 'अवधि',
    dial: 'वैदिक घड़ी। विवरण के लिए कोई खंड चुनें।', centerLabel: 'घटी : विघटी', periods: 'दैनिक काल',
    standardTime: 'मानक समय', sinceSunrise: (duration, sunrise) => `${sunrise} के सूर्योदय से ${duration}`,
    scaleNote: (zero, five, ten, sixty) => `बाहरी पैमाना: ज्यामितीय सूर्योदय से बीती घटियाँ, ${zero} से ${sixty} तक (${zero}, ${five}, ${ten} …)।`,
    ringNote: {
      muhurta: (one, fifteen) => `भीतरी वलय: मुहूर्त, दिन के लिए ${one}–${fifteen} और रात के लिए फिर ${one}–${fifteen}।`,
      hora: count => `भीतरी वलय: ${count} होराएँ, ग्रह के संक्षिप्त नाम सहित।`,
    },
    horizonNote: {
      muhurta: 'सूर्योदय और सूर्यास्त दृश्य हैं (सूर्य का ऊपरी किनारा, वायुमंडलीय अपवर्तन सहित), और वलय दृश्य सूर्योदयों के बीच चलता है। नीचे की सूची में घटियाँ दृश्य सूर्योदय से गिनी गई हैं।',
      hora: 'सूर्योदय और सूर्यास्त ज्यामितीय हैं (सूर्य का केंद्र क्षितिज पर), और वलय ज्यामितीय सूर्योदयों के बीच चलता है। दैनिक काल के चाप सदैव दृश्य दिन के अनुसार रहते हैं। नीचे की सूची में होरा की घटियाँ ज्यामितीय सूर्योदय से और दैनिक काल की घटियाँ दृश्य सूर्योदय से गिनी गई हैं।',
    },
    tones: { neutral: 'सामान्य', best: 'सर्वोत्तम' },
    muhurtas: ['रुद्र', 'अहि', 'मित्र', 'पितृ', 'वसु', 'वर', 'विश्वेदेव', 'अभिजित', 'सतमुखी', 'पुरुहूत', 'वाहिनी', 'नक्तनकर', 'वरुण', 'अर्यमा', 'भग',
      'गिरीश', 'अजपाद', 'अहिर्बुध्न्य', 'पुष्य', 'अश्विनी', 'यम', 'अग्नि', 'विधातृ', 'चण्ड', 'अदिति', 'जीव', 'विष्णु', 'द्युमद्गद्युति', 'ब्रह्म', 'समुद्र'],
  },
  kn: {
    ishtaKaal: 'ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಿಂದ (ಇಷ್ಟಕಾಲ)', dayOverview: 'ದಿನದ ಅವಲೋಕನ',
    dayNote: 'ನೇರ ಇಷ್ಟಕಾಲ ಮತ್ತು ಮುಳ್ಳು ಇಂದಿಗೆ ಮಾತ್ರ ಕಾಣಿಸುತ್ತವೆ. ಸಮಯಗಳನ್ನು ನೋಡಲು ಒಂದು ಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.', dayLength: 'ದಿನಮಾನ', nightLength: 'ರಾತ್ರಿಮಾನ',
    muhurta: 'ಮುಹೂರ್ತ', day: 'ಹಗಲು', night: 'ರಾತ್ರಿ', length: 'ಅವಧಿ',
    dial: 'ವೈದಿಕ ಗಡಿಯಾರ. ವಿವರಕ್ಕಾಗಿ ಒಂದು ಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.', centerLabel: 'ಘಟಿ : ವಿಘಟಿ', periods: 'ದೈನಂದಿನ ಕಾಲ',
    standardTime: 'ಪ್ರಮಾಣಿತ ಸಮಯ', sinceSunrise: (duration, sunrise) => `${sunrise} ಸೂರ್ಯೋದಯದಿಂದ ${duration}`,
    scaleNote: (zero, five, ten, sixty) => `ಹೊರ ಮಾಪಕ: ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಿಂದ ಕಳೆದ ಘಟಿಗಳು, ${zero} ರಿಂದ ${sixty} ರವರೆಗೆ (${zero}, ${five}, ${ten} …).`,
    ringNote: {
      muhurta: (one, fifteen) => `ಒಳ ಉಂಗುರ: ಮುಹೂರ್ತಗಳು, ಹಗಲಿಗೆ ${one}–${fifteen} ಮತ್ತು ರಾತ್ರಿಗೆ ಮತ್ತೆ ${one}–${fifteen}.`,
      hora: count => `ಒಳ ಉಂಗುರ: ${count} ಹೋರೆಗಳು, ಗ್ರಹದ ಸಂಕ್ಷಿಪ್ತ ಹೆಸರಿನೊಂದಿಗೆ.`,
    },
    horizonNote: {
      muhurta: 'ಸೂರ್ಯೋದಯ ಮತ್ತು ಸೂರ್ಯಾಸ್ತ ಗೋಚರ ಸಮಯಗಳು (ಸೂರ್ಯನ ಮೇಲಂಚು, ವಕ್ರೀಭವನ ಸಹಿತ), ಮತ್ತು ಉಂಗುರ ಗೋಚರ ಸೂರ್ಯೋದಯಗಳ ನಡುವೆ ಸಾಗುತ್ತದೆ. ಕೆಳಗಿನ ಪಟ್ಟಿಯಲ್ಲಿನ ಘಟಿಗಳನ್ನು ಗೋಚರ ಸೂರ್ಯೋದಯದಿಂದ ಎಣಿಸಲಾಗಿದೆ.',
      hora: 'ಸೂರ್ಯೋದಯ ಮತ್ತು ಸೂರ್ಯಾಸ್ತ ಜ್ಯಾಮಿತೀಯ ಸಮಯಗಳು (ಸೂರ್ಯನ ಕೇಂದ್ರ ದಿಗಂತದಲ್ಲಿರುವಾಗ), ಮತ್ತು ಉಂಗುರ ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯಗಳ ನಡುವೆ ಸಾಗುತ್ತದೆ. ದೈನಂದಿನ ಕಾಲದ ಚಾಪಗಳು ಯಾವಾಗಲೂ ಗೋಚರ ದಿನವನ್ನು ಅನುಸರಿಸುತ್ತವೆ. ಕೆಳಗಿನ ಪಟ್ಟಿಯಲ್ಲಿ ಹೋರಾ ಘಟಿಗಳನ್ನು ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಿಂದ ಮತ್ತು ದೈನಂದಿನ ಕಾಲದ ಘಟಿಗಳನ್ನು ಗೋಚರ ಸೂರ್ಯೋದಯದಿಂದ ಎಣಿಸಲಾಗಿದೆ.',
    },
    tones: { neutral: 'ಸಾಮಾನ್ಯ', best: 'ಅತ್ಯುತ್ತಮ' },
    muhurtas: ['ರುದ್ರ', 'ಅಹಿ', 'ಮಿತ್ರ', 'ಪಿತೃ', 'ವಸು', 'ವರ', 'ವಿಶ್ವೇದೇವ', 'ಅಭಿಜಿತ್', 'ಸತಮುಖಿ', 'ಪುರುಹೂತ', 'ವಾಹಿನಿ', 'ನಕ್ತನಕರ', 'ವರುಣ', 'ಅರ್ಯಮ', 'ಭಗ',
      'ಗಿರೀಶ', 'ಅಜಪಾದ', 'ಅಹಿರ್ಬುಧ್ನ್ಯ', 'ಪುಷ್ಯ', 'ಅಶ್ವಿನಿ', 'ಯಮ', 'ಅಗ್ನಿ', 'ವಿಧಾತೃ', 'ಚಂಡ', 'ಅದಿತಿ', 'ಜೀವ', 'ವಿಷ್ಣು', 'ದ್ಯುಮದ್ಗದ್ಯುತಿ', 'ಬ್ರಹ್ಮ', 'ಸಮುದ್ರ'],
  },
}
