import { splitVighatis, vighatisPerGhati } from '../astro/ghati-time.ts'
import type { Language } from './language.ts'

export const birthPanchangaWords = {
  en: {
    title: 'Birth Details', yearMonth: 'Lunar Year and Month', vedicWeekday: 'Vedic Weekday',
    atBirth: 'at birth',
    atGeometricSunrise: 'At geometric sunrise',
    phaseBegan: (time: string) => `Began at ${time}`,
    phaseBegins: (name: string, time: string) => `${name} begins at ${time}`,
    dashaBalance: 'Mahadasha Balance at Birth',
    dashaEnds: (time: string) => `Ends ${time}`,
    navamsaTimeSensitivity: (minutes: string, earlier: string, later: string) => `Navamsa Lagna with a birth time ${minutes} minutes earlier or later · ${earlier} earlier, ${later} later.`,
    hora: 'Hora Lord', mahakalaHora: 'Mahakala Hora', kaala: 'Kaala Lord', mahakala: 'Mahakala',
    horaSign: '5-minute sign', geometricSunrise: 'Geometric Sunrise', remaining: 'remaining', unavailable: 'Unavailable on this Vedic day',
    sunriseNote: {
      apparent: 'is when the Sun’s upper edge first becomes visible at a level horizon, accounting for the way air bends sunlight.',
      geometric: 'is when the Sun’s center crosses that horizon, ignoring atmospheric bending.',
      zeroLead: 'Kundali Kit uses this moment as',
      zero: 'zero for Ghati and Vighati.',
    },
    ghatiVighati: 'Ghati and Vighati',
    ghatiTime: (ghati: string, vighati: string) => `${ghati} ghati ${vighati} vighati from geometric sunrise`,
    adhika: 'Adhika', nija: 'Nija', directions: ['N', 'S', 'E', 'W'],
    months: ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashvina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'],
    nityas: ['Kameshwari', 'Bhaga Malini', 'Nitya Klinna', 'Bherunda', 'Vahnivasini', 'Mahavajreshwari', 'Shiva Duti', 'Tvarita', 'Kula Sundari', 'Nitya', 'Nila Pataka', 'Vijaya', 'Sarvamangala', 'Jvala Malini', 'Chitra'],
    years: [
      'Prabhava', 'Vibhava', 'Shukla', 'Pramoda', 'Prajotpatti', 'Angirasa', 'Shrimukha', 'Bhava', 'Yuva', 'Dhata',
      'Ishvara', 'Bahudhanya', 'Pramathi', 'Vikrama', 'Vrisha', 'Chitrabhanu', 'Svabhanu', 'Tarana', 'Parthiva', 'Vyaya',
      'Sarvajit', 'Sarvadhari', 'Virodhi', 'Vikriti', 'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukhi',
      'Hevilambi', 'Vilambi', 'Vikari', 'Sharvari', 'Plava', 'Shubhakrit', 'Shobhakrit', 'Krodhi', 'Vishvavasu', 'Parabhava',
      'Plavanga', 'Kilaka', 'Saumya', 'Sadharana', 'Virodhikrit', 'Paridhavi', 'Pramadicha', 'Ananda', 'Rakshasa', 'Nala',
      'Pingala', 'Kalayukti', 'Siddharthi', 'Raudra', 'Durmati', 'Dundubhi', 'Rudhirodgari', 'Raktakshi', 'Krodhana', 'Akshaya',
    ],
  },
  hi: {
    title: 'जन्म विवरण', yearMonth: 'चांद्र वर्ष और मास', vedicWeekday: 'वैदिक वार',
    atBirth: 'जन्म के समय',
    atGeometricSunrise: 'ज्यामितीय सूर्योदय पर',
    phaseBegan: (time: string) => `${time} पर आरंभ`,
    phaseBegins: (name: string, time: string) => `${name} का आरंभ ${time} पर`,
    dashaBalance: 'जन्म के समय शेष महादशा',
    dashaEnds: (time: string) => `${time} पर समाप्त`,
    navamsaTimeSensitivity: (minutes: string, earlier: string, later: string) => `जन्म समय से ${minutes} मिनट पहले और बाद का नवांश लग्न · पहले ${earlier}, बाद में ${later}।`,
    hora: 'होरा स्वामी', mahakalaHora: 'महाकाल होरा', kaala: 'काल स्वामी', mahakala: 'महाकाल',
    horaSign: 'पाँच मिनट की राशि', geometricSunrise: 'ज्यामितीय सूर्योदय', remaining: 'शेष', unavailable: 'इस वैदिक दिन के लिए उपलब्ध नहीं',
    sunriseNote: {
      apparent: 'तब होता है जब सूर्य का ऊपरी किनारा समतल क्षितिज पर पहली बार दिखाई देता है। इसमें वायुमंडलीय अपवर्तन को ध्यान में रखा जाता है।',
      geometric: 'तब होता है जब सूर्य का केंद्र उस क्षितिज को पार करता है। इसमें वायुमंडलीय अपवर्तन की गणना नहीं होती।',
      zeroLead: 'कुंडली किट में यही क्षण',
      zero: 'घटी और विघटी का शून्य बिंदु है।',
    },
    ghatiVighati: 'घटी और विघटी',
    ghatiTime: (ghati: string, vighati: string) => `ज्यामितीय सूर्योदय से ${ghati} घटी ${vighati} विघटी`,
    adhika: 'अधिक', nija: 'निज', directions: ['उ', 'द', 'पू', 'प'],
    months: ['चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद', 'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'],
    nityas: ['कामेश्वरी', 'भगमालिनी', 'नित्य क्लिन्ना', 'भेरुण्डा', 'वह्निवासिनी', 'महावज्रेश्वरी', 'शिवदूती', 'त्वरिता', 'कुलसुन्दरी', 'नित्या', 'नीलपताका', 'विजया', 'सर्वमंगला', 'ज्वालामालिनी', 'चित्रा'],
    years: [
      'प्रभव', 'विभव', 'शुक्ल', 'प्रमोद', 'प्रजोत्पत्ति', 'आंगिरस', 'श्रीमुख', 'भाव', 'युव', 'धाता',
      'ईश्वर', 'बहुधान्य', 'प्रमाथी', 'विक्रम', 'वृष', 'चित्रभानु', 'स्वभानु', 'तारण', 'पार्थिव', 'व्यय',
      'सर्वजित्', 'सर्वधारी', 'विरोधी', 'विकृति', 'खर', 'नन्दन', 'विजय', 'जय', 'मन्मथ', 'दुर्मुखी',
      'हेविलम्बी', 'विलम्बी', 'विकारी', 'शार्वरी', 'प्लव', 'शुभकृत्', 'शोभकृत्', 'क्रोधी', 'विश्वावसु', 'पराभव',
      'प्लवंग', 'कीलक', 'सौम्य', 'साधारण', 'विरोधिकृत्', 'परिधावी', 'प्रमादीच', 'आनन्द', 'राक्षस', 'नल',
      'पिंगल', 'कालयुक्ति', 'सिद्धार्थी', 'रौद्र', 'दुर्मति', 'दुन्दुभि', 'रुधिरोद्गारी', 'रक्ताक्षी', 'क्रोधन', 'अक्षय',
    ],
  },
  kn: {
    title: 'ಜನ್ಮ ವಿವರಗಳು', yearMonth: 'ಚಾಂದ್ರ ಸಂವತ್ಸರ ಮತ್ತು ಮಾಸ', vedicWeekday: 'ವೈದಿಕ ವಾರ',
    atBirth: 'ಜನ್ಮ ಸಮಯದಲ್ಲಿ',
    atGeometricSunrise: 'ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಲ್ಲಿ',
    phaseBegan: (time: string) => `ಆರಂಭ · ${time}`,
    phaseBegins: (name: string, time: string) => `${name} ಆರಂಭ · ${time}`,
    dashaBalance: 'ಜನ್ಮಕಾಲದ ಮಹಾದಶಾ ಶೇಷ',
    dashaEnds: (time: string) => `ಮುಕ್ತಾಯ · ${time}`,
    navamsaTimeSensitivity: (minutes: string, earlier: string, later: string) => `ಜನ್ಮ ಸಮಯಕ್ಕಿಂತ ${minutes} ನಿಮಿಷ ಮುಂಚೆ ಮತ್ತು ನಂತರದ ನವಾಂಶ ಲಗ್ನ · ಮುಂಚೆ ${earlier}, ನಂತರ ${later}.`,
    hora: 'ಹೋರಾ ಅಧಿಪತಿ', mahakalaHora: 'ಮಹಾಕಾಲ ಹೋರಾ', kaala: 'ಕಾಲ ಅಧಿಪತಿ', mahakala: 'ಮಹಾಕಾಲ',
    horaSign: 'ಐದು ನಿಮಿಷದ ರಾಶಿ', geometricSunrise: 'ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯ', remaining: 'ಉಳಿದಿದೆ', unavailable: 'ಈ ವೈದಿಕ ದಿನಕ್ಕೆ ಲಭ್ಯವಿಲ್ಲ',
    sunriseNote: {
      apparent: 'ಎಂದರೆ ಸೂರ್ಯನ ಮೇಲಂಚು ಸಮತಟ್ಟಾದ ದಿಗಂತದಲ್ಲಿ ಮೊದಲ ಬಾರಿಗೆ ಕಾಣುವ ಕ್ಷಣ. ಇದರಲ್ಲಿ ವಾತಾವರಣದ ವಕ್ರೀಭವನವನ್ನು ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ.',
      geometric: 'ಎಂದರೆ ವಾತಾವರಣದ ವಕ್ರೀಭವನವನ್ನು ಪರಿಗಣಿಸದೆ ಸೂರ್ಯನ ಕೇಂದ್ರವು ಅದೇ ದಿಗಂತವನ್ನು ದಾಟುವ ಕ್ಷಣ.',
      zeroLead: 'ಕುಂಡಲಿ ಕಿಟ್‌ನಲ್ಲಿ ಈ ಕ್ಷಣವೇ',
      zero: 'ಘಟಿ ಮತ್ತು ವಿಘಟಿಗಳ ಆರಂಭಬಿಂದು.',
    },
    ghatiVighati: 'ಘಟಿ ಮತ್ತು ವಿಘಟಿ',
    ghatiTime: (ghati: string, vighati: string) => `ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯದಿಂದ ${ghati} ಘಟಿ ${vighati} ವಿಘಟಿ`,
    adhika: 'ಅಧಿಕ', nija: 'ನಿಜ', directions: ['ಉ', 'ದ', 'ಪೂ', 'ಪ'],
    months: ['ಚೈತ್ರ', 'ವೈಶಾಖ', 'ಜ್ಯೇಷ್ಠ', 'ಆಷಾಢ', 'ಶ್ರಾವಣ', 'ಭಾದ್ರಪದ', 'ಆಶ್ವಯುಜ', 'ಕಾರ್ತಿಕ', 'ಮಾರ್ಗಶಿರ', 'ಪುಷ್ಯ', 'ಮಾಘ', 'ಫಾಲ್ಗುಣ'],
    nityas: ['ಕಾಮೇಶ್ವರಿ', 'ಭಗಮಾಲಿನಿ', 'ನಿತ್ಯ ಕ್ಲಿನ್ನಾ', 'ಭೇರುಂಡಾ', 'ವಹ್ನಿವಾಸಿನಿ', 'ಮಹಾವಜ್ರೇಶ್ವರಿ', 'ಶಿವದೂತಿ', 'ತ್ವರಿತಾ', 'ಕುಲಸುಂದರಿ', 'ನಿತ್ಯಾ', 'ನೀಲಪತಾಕಾ', 'ವಿಜಯಾ', 'ಸರ್ವಮಂಗಳಾ', 'ಜ್ವಾಲಾಮಾಲಿನಿ', 'ಚಿತ್ರಾ'],
    years: [
      'ಪ್ರಭವ', 'ವಿಭವ', 'ಶುಕ್ಲ', 'ಪ್ರಮೋದ', 'ಪ್ರಜೋತ್ಪತ್ತಿ', 'ಆಂಗೀರಸ', 'ಶ್ರೀಮುಖ', 'ಭವ', 'ಯುವ', 'ಧಾತೃ',
      'ಈಶ್ವರ', 'ಬಹುಧಾನ್ಯ', 'ಪ್ರಮಾಥಿ', 'ವಿಕ್ರಮ', 'ವೃಷ', 'ಚಿತ್ರಭಾನು', 'ಸ್ವಭಾನು', 'ತಾರಣ', 'ಪಾರ್ಥಿವ', 'ವ್ಯಯ',
      'ಸರ್ವಜಿತ್', 'ಸರ್ವಧಾರಿ', 'ವಿರೋಧಿ', 'ವಿಕೃತಿ', 'ಖರ', 'ನಂದನ', 'ವಿಜಯ', 'ಜಯ', 'ಮನ್ಮಥ', 'ದುರ್ಮುಖಿ',
      'ಹೇವಿಳಂಬಿ', 'ವಿಳಂಬಿ', 'ವಿಕಾರಿ', 'ಶಾರ್ವರಿ', 'ಪ್ಲವ', 'ಶುಭಕೃತ್', 'ಶೋಭಕೃತ್', 'ಕ್ರೋಧಿ', 'ವಿಶ್ವಾವಸು', 'ಪರಾಭವ',
      'ಪ್ಲವಂಗ', 'ಕೀಲಕ', 'ಸೌಮ್ಯ', 'ಸಾಧಾರಣ', 'ವಿರೋಧಿಕೃತ್', 'ಪರಿಧಾವಿ', 'ಪ್ರಮಾದೀಚ', 'ಆನಂದ', 'ರಾಕ್ಷಸ', 'ನಳ',
      'ಪಿಂಗಳ', 'ಕಾಳಯುಕ್ತಿ', 'ಸಿದ್ಧಾರ್ಥಿ', 'ರೌದ್ರ', 'ದುರ್ಮತಿ', 'ದುಂದುಭಿ', 'ರುಧಿರೋದ್ಗಾರಿ', 'ರಕ್ತಾಕ್ಷಿ', 'ಕ್ರೋಧನ', 'ಅಕ್ಷಯ',
    ],
  },
}

export function formatGhatiTime(elapsedGhatis: number, language: Language, locale: string) {
  const { ghati, vighati } = splitVighatis(Math.round(elapsedGhatis * vighatisPerGhati))
  const integer = new Intl.NumberFormat(locale, { useGrouping: false })
  return birthPanchangaWords[language].ghatiTime(integer.format(ghati), integer.format(vighati))
}
