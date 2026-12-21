import type { Language } from '../shared/language.ts'

export const conventionSources = {
  astronomyEngine: 'https://github.com/cosinekitty/astronomy/tree/master/source/js',
  chitra: 'https://www.astro.com/swisseph/swisseph.pdf',
  horizon: 'https://aa.usno.navy.mil/faq/RST_defs',
  panchanga: 'https://packolkata.imd.gov.in/panchang/en/explanation',
  vargas: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-6',
  mandi: 'https://www.panchanga.lv/wp-content/uploads/2020/06/Introduction-to-Vedic-Astrology-Sanjay-Rath.pdf#page=93',
  ashtakavarga: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-66',
  dasha: 'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46',
  validation: 'https://github.com/KundaliKit/KundaliKit/blob/main/docs/calculation-validation.md',
} as const

export const conventionSections = [
  ['positions', ['astronomyEngine', 'chitra']],
  ['timing', ['horizon']],
  ['panchanga', ['panchanga']],
  ['charts', ['vargas']],
  ['mandi', ['mandi']],
  ['ashtakavarga', ['ashtakavarga']],
  ['dasha', ['dasha']],
  ['validation', ['validation']],
] as const satisfies readonly [string, readonly (keyof typeof conventionSources)[]][]

type ConventionCopy = {
  intro: string
  opensInNewTab: string
  sections: Record<typeof conventionSections[number][0], { title: string; detail: string }>
  sources: Record<keyof typeof conventionSources, string>
}

export const conventionMessages: Record<Language, ConventionCopy> = {
  en: {
    intro: 'How Kundali Kit calculates charts and Panchanga, and which sources we use to check the results.',
    opensInNewTab: 'opens in a new tab',
    sections: {
      positions: {
        title: 'Planetary positions and ayanamsa',
        detail: 'Sidereal charts use geometric geocentric longitudes from Astronomy Engine. The default ayanamsa is N. C. Lahiri. You can also choose True Lahiri (Chitrapaksha), which places Spica at 0° Libra, or B. V. Raman, or apply a custom correction. Rahu uses the mean lunar node, with Ketu 180° opposite. The Planetary Positions page marks a planet vakri when its longitude is decreasing, and Asta when Mars, Mercury, Jupiter, Venus, or Saturn lies within the classical limit of the Sun: 17°, 14°, 11°, 10°, and 15°. Retrograde Mercury and Venus use 12° and 8°. Eclipses come from Astronomy Engine’s eclipse search. The Eclipses page gives the rashi and nakshatra of the Sun or Moon at greatest eclipse and counts an eclipse as visible only while that body is above the horizon at your place.',
      },
      timing: {
        title: 'Local time, sunrise, and birth timing',
        detail: 'Kundali Kit resolves the entered local date and time to UTC using the chosen time zone or fixed offset. Civil sunrise and sunset use the Sun’s upper limb with standard refraction. The report shows the calendar weekday, which changes at midnight, and adds the Vedic weekday when the two differ. Hora, Kaala, Mandi, and Janma Ghati count from the geometric center crossing, with the preceding sunrise for pre-dawn births. One ghati is 24 minutes and one vighati is 24 seconds. Visha and Amrita Ghati start at a fixed point in each nakshatra and last four sixtieths of it. Mahakala Hora begins at 06:00 local mean solar time, and Mahakala Kaala begins at 06:00 civil time.',
      },
      panchanga: {
        title: 'Panchanga at sunrise and at birth',
        detail: 'Tithi and karana follow the geometric Moon–Sun longitude difference in steps of 12° and 6°. Nakshatra uses the Moon’s sidereal longitude and yoga uses the sum of the Sun’s and Moon’s sidereal longitudes. The calendar uses the tithi at local sunrise, or at the start of the local date on days without sunrise. The birth report shows the birth values and gives the tithi, nakshatra, yoga and karana at sunrise separately. Amanta lunar months begin at new moon.',
      },
      charts: {
        title: 'Bhavas and divisional charts',
        detail: 'The Rashi chart places each body in its sidereal sign. For Bhava Chalit, the arcs between the Ascendant, Midheaven, and their opposite points are trisected to find Bhava midpoints. Boundaries fall halfway between adjacent midpoints. Divisional charts use each body’s full-precision sidereal longitude.',
      },
      mandi: {
        title: 'Mandi',
        detail: 'The daylight or nighttime interval is divided into eight equal portions. Mandi is the sidereal Ascendant at the midpoint of Saturn’s portion. The rule uses the Vedic weekday and the geometric sunrise and sunset.',
      },
      ashtakavarga: {
        title: 'Ashtakavarga',
        detail: 'The unreduced table uses Parashara’s contributor rules for the seven planets and Lagna. Sarvashtakavarga adds the seven planetary rows by sign and totals 337 points across the zodiac.',
      },
      dasha: {
        title: 'Vimshottari Dasha',
        detail: 'The Moon’s birth nakshatra determines the opening Mahadasha. The fraction of that nakshatra remaining at birth sets the opening balance. Dasha and Bhukti dates use the full-precision Moon longitude and a year of 365.25 days.',
      },
      validation: {
        title: 'How we verify the calculations',
        detail: 'The table shows selected benchmark results against independent ephemerides and almanacs. We also check classical rules with worked examples and synthetic charts.',
      },
    },
    sources: {
      astronomyEngine: 'Astronomy Engine reference', chitra: 'Swiss Ephemeris documentation', horizon: 'U.S. Naval Observatory rise and set definitions',
      panchanga: 'IMD Rashtriya Panchang calculation notes', vargas: 'Brihat Parashara Hora Shastra, chapter 6',
      mandi: 'Sanjay Rath, Introduction to Vedic Astrology', ashtakavarga: 'Brihat Parashara Hora Shastra, chapter 66',
      dasha: 'Brihat Parashara Hora Shastra, chapter 46', validation: 'Kundali Kit calculation validation notes',
    },
  },
  kn: {
    intro: 'ಕುಂಡಲಿ ಕಿಟ್ ಕುಂಡಲಿ ಮತ್ತು ಪಂಚಾಂಗವನ್ನು ಹೇಗೆ ಲೆಕ್ಕ ಹಾಕುತ್ತದೆ ಹಾಗೂ ಫಲಿತಾಂಶಗಳನ್ನು ಯಾವ ಮೂಲಗಳೊಂದಿಗೆ ಪರಿಶೀಲಿಸುತ್ತದೆ ಎಂಬ ವಿವರಗಳು.',
    opensInNewTab: 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ',
    sections: {
      positions: {
        title: 'ಗ್ರಹಸ್ಥಿತಿಗಳು ಮತ್ತು ಅಯನಾಂಶ',
        detail: 'ನಿರಯಣ ಕುಂಡಲಿಗೆ Astronomy Engine ಮೂಲಕ ಲೆಕ್ಕ ಹಾಕಿದ ಭೂಕೇಂದ್ರಿತ ಜ್ಯಾಮಿತೀಯ ರೇಖಾಂಶಗಳನ್ನು ಬಳಸಲಾಗುತ್ತದೆ. ಪೂರ್ವನಿಯೋಜಿತ ಅಯನಾಂಶ ಎನ್. ಸಿ. ಲಾಹಿರಿ. ಚಿತ್ರಾ ತಾರೆ ಸ್ಪೈಕಾವನ್ನು ತುಲಾ ರಾಶಿಯ 0° ನಲ್ಲಿ ಇರಿಸುವ ಟ್ರೂ ಲಾಹಿರಿ (ಚಿತ್ರಪಕ್ಷ) ಅಥವಾ ಬಿ. ವಿ. ರಾಮನ್ ಅಯನಾಂಶವನ್ನೂ ಆಯ್ಕೆ ಮಾಡಬಹುದು ಅಥವಾ ಸ್ವಂತ ತಿದ್ದುಪಡಿಯನ್ನು ಅನ್ವಯಿಸಬಹುದು. ರಾಹುವಿಗೆ ಚಂದ್ರನ ಸರಾಸರಿ ಆರೋಹಣ ನೋಡ್ ಅನ್ನು ಬಳಸಲಾಗುತ್ತದೆ. ಕೇತು ಅದಕ್ಕೆ 180° ಎದುರಿರುತ್ತದೆ. ಗ್ರಹಸ್ಥಿತಿಗಳ ಪುಟವು ಗ್ರಹದ ರೇಖಾಂಶ ಕಡಿಮೆಯಾಗುತ್ತಿದ್ದರೆ ಅದನ್ನು ವಕ್ರ ಎಂದು ಮತ್ತು ಕುಜ, ಬುಧ, ಗುರು, ಶುಕ್ರ ಅಥವಾ ಶನಿಯು ಸೂರ್ಯನಿಂದ ಶಾಸ್ತ್ರೀಯ ಮಿತಿಯೊಳಗೆ ಇದ್ದರೆ ಅಸ್ತ ಎಂದು ತೋರಿಸುತ್ತದೆ: ಕ್ರಮವಾಗಿ 17°, 14°, 11°, 10° ಮತ್ತು 15°. ವಕ್ರ ಬುಧ ಮತ್ತು ಶುಕ್ರರಿಗೆ 12° ಮತ್ತು 8°. ಗ್ರಹಣಗಳನ್ನು Astronomy Engine ನ ಗ್ರಹಣ ಹುಡುಕಾಟದಿಂದ ಪಡೆಯಲಾಗುತ್ತದೆ. ಗ್ರಹಣ ಪುಟವು ಗರಿಷ್ಠ ಗ್ರಹಣದ ಸಮಯದಲ್ಲಿ ಸೂರ್ಯ ಅಥವಾ ಚಂದ್ರನ ರಾಶಿ ಮತ್ತು ನಕ್ಷತ್ರವನ್ನು ತೋರಿಸುತ್ತದೆ ಮತ್ತು ಆ ಗ್ರಹವು ನಿಮ್ಮ ಸ್ಥಳದಲ್ಲಿ ದಿಗಂತದ ಮೇಲೆ ಇರುವಾಗ ಮಾತ್ರ ಗ್ರಹಣ ಕಾಣಿಸುತ್ತದೆ ಎಂದು ಪರಿಗಣಿಸುತ್ತದೆ.',
      },
      timing: {
        title: 'ಸ್ಥಳೀಯ ಸಮಯ, ಸೂರ್ಯೋದಯ ಮತ್ತು ಜನ್ಮ ಸಮಯ',
        detail: 'ನಮೂದಿಸಿದ ಸ್ಥಳೀಯ ದಿನಾಂಕ ಮತ್ತು ಸಮಯವನ್ನು ಆಯ್ದ ಸಮಯ ವಲಯ ಅಥವಾ ನಿಗದಿತ ಸಮಯ ವ್ಯತ್ಯಾಸದ ಮೂಲಕ UTC ಗೆ ಪರಿವರ್ತಿಸಲಾಗುತ್ತದೆ. ಸಾಮಾನ್ಯ ಸೂರ್ಯೋದಯ ಮತ್ತು ಸೂರ್ಯಾಸ್ತದ ಲೆಕ್ಕದಲ್ಲಿ ಸೂರ್ಯನ ಮೇಲಂಚು ಮತ್ತು ಪ್ರಮಾಣಿತ ವಕ್ರೀಭವನವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ. ವರದಿಯು ಕ್ಯಾಲೆಂಡರ್ ವಾರವನ್ನು ತೋರಿಸುತ್ತದೆ; ಅದು ಮಧ್ಯರಾತ್ರಿ ಬದಲಾಗುತ್ತದೆ. ವೈದಿಕ ವಾರ ಬೇರೆಯಾಗಿದ್ದರೆ ಅದನ್ನೂ ತೋರಿಸುತ್ತದೆ. ಹೋರಾ, ಕಾಲ, ಮಾಂದಿ ಮತ್ತು ಜನ್ಮ ಘಟಿಯನ್ನು ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯಕೇಂದ್ರದ ದಿಗಂತ ದಾಟುವಿಕೆಯಿಂದ ಎಣಿಸಲಾಗುತ್ತದೆ. ಸೂರ್ಯೋದಯಕ್ಕೂ ಮುಂಚಿನ ಜನನಕ್ಕೆ ಹಿಂದಿನ ಸೂರ್ಯೋದಯವನ್ನು ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ. ಒಂದು ಘಟಿಗೆ 24 ನಿಮಿಷ, ಒಂದು ವಿಘಟಿಗೆ 24 ಸೆಕೆಂಡ್. ವಿಷ ಮತ್ತು ಅಮೃತ ಘಟಿಗಳು ಪ್ರತಿ ನಕ್ಷತ್ರದ ನಿಗದಿತ ಬಿಂದುವಿನಲ್ಲಿ ಆರಂಭವಾಗಿ ನಕ್ಷತ್ರದ ಅರವತ್ತರಲ್ಲಿ ನಾಲ್ಕು ಭಾಗದಷ್ಟು ಇರುತ್ತವೆ. ಮಹಾಕಾಲ ಹೋರಾ ಸ್ಥಳೀಯ ಸರಾಸರಿ ಸೌರ ಸಮಯದ 06:00 ಕ್ಕೆ, ಮಹಾಕಾಲವು ಸ್ಥಳೀಯ ಗಡಿಯಾರದ 06:00 ಕ್ಕೆ ಆರಂಭವಾಗುತ್ತದೆ.',
      },
      panchanga: {
        title: 'ಸೂರ್ಯೋದಯದ ಮತ್ತು ಜನ್ಮ ಸಮಯದ ಪಂಚಾಂಗ',
        detail: 'ತಿಥಿ ಮತ್ತು ಕರಣವನ್ನು ಚಂದ್ರ ಮತ್ತು ಸೂರ್ಯನ ಜ್ಯಾಮಿತೀಯ ರೇಖಾಂಶದ ವ್ಯತ್ಯಾಸದಿಂದ ಅನುಕ್ರಮವಾಗಿ 12° ಮತ್ತು 6° ಹಂತಗಳಲ್ಲಿ ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ. ನಕ್ಷತ್ರಕ್ಕೆ ಚಂದ್ರನ ನಿರಯಣ ರೇಖಾಂಶ ಮತ್ತು ಯೋಗಕ್ಕೆ ಸೂರ್ಯ ಹಾಗೂ ಚಂದ್ರನ ನಿರಯಣ ರೇಖಾಂಶಗಳ ಮೊತ್ತವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ. ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ ಸ್ಥಳೀಯ ಸೂರ್ಯೋದಯದ ತಿಥಿಯನ್ನು ತೋರಿಸಲಾಗುತ್ತದೆ. ಸೂರ್ಯೋದಯವಿಲ್ಲದ ದಿನ ಸ್ಥಳೀಯ ದಿನದ ಆರಂಭದ ತಿಥಿಯನ್ನು ತೋರಿಸಲಾಗುತ್ತದೆ. ಜನ್ಮ ವರದಿಯಲ್ಲಿ ಜನ್ಮ ಸಮಯದ ಮೌಲ್ಯಗಳ ಜೊತೆಗೆ ಸೂರ್ಯೋದಯದ ತಿಥಿ, ನಕ್ಷತ್ರ, ಯೋಗ ಮತ್ತು ಕರಣವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ತೋರಿಸಲಾಗುತ್ತದೆ. ಅಮಾಂತ ಚಾಂದ್ರ ಮಾಸವು ಅಮಾವಾಸ್ಯೆಯ ಅಂತ್ಯದಲ್ಲಿ ಆರಂಭವಾಗುತ್ತದೆ.',
      },
      charts: {
        title: 'ಭಾವಗಳು ಮತ್ತು ವರ್ಗ ಕುಂಡಲಿಗಳು',
        detail: 'ರಾಶಿ ಕುಂಡಲಿಯಲ್ಲಿ ಗ್ರಹಗಳನ್ನು ಅವುಗಳ ನಿರಯಣ ರಾಶಿಗಳಲ್ಲಿ ಇರಿಸಲಾಗುತ್ತದೆ. ಭಾವ ಚಲಿತದಲ್ಲಿ ಲಗ್ನ, ಮಧ್ಯಾಕಾಶ ಮತ್ತು ಅವುಗಳ ಎದುರು ಬಿಂದುಗಳ ನಡುವಿನ ಚಾಪಗಳನ್ನು ತಲಾ ಮೂರು ಸಮಭಾಗಗಳಾಗಿ ವಿಂಗಡಿಸಿ ಭಾವ ಮಧ್ಯಬಿಂದುಗಳನ್ನು ಕಂಡುಹಿಡಿಯಲಾಗುತ್ತದೆ. ಪಕ್ಕದ ಎರಡು ಮಧ್ಯಬಿಂದುಗಳ ನಡುವಿನ ಅರ್ಧಬಿಂದುವೇ ಭಾವದ ಗಡಿ. ವರ್ಗ ಕುಂಡಲಿಗಳಿಗೆ ಪೂರ್ಣ ನಿಖರತೆಯ ನಿರಯಣ ರೇಖಾಂಶವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
      },
      mandi: {
        title: 'ಮಾಂದಿ',
        detail: 'ಹಗಲು ಅಥವಾ ರಾತ್ರಿಯ ಅವಧಿಯನ್ನು ಎಂಟು ಸಮಭಾಗಗಳಾಗಿ ವಿಂಗಡಿಸಲಾಗುತ್ತದೆ. ಶನಿಯ ಭಾಗದ ಮಧ್ಯದಲ್ಲಿರುವ ನಿರಯಣ ಲಗ್ನವೇ ಮಾಂದಿ. ಈ ಲೆಕ್ಕಕ್ಕೆ ವೈದಿಕ ವಾರ ಮತ್ತು ಜ್ಯಾಮಿತೀಯ ಸೂರ್ಯೋದಯ ಹಾಗೂ ಸೂರ್ಯಾಸ್ತವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
      },
      ashtakavarga: {
        title: 'ಅಷ್ಟಕವರ್ಗ',
        detail: 'ಶೋಧನೆಗೆ ಮುಂಚಿನ ಅಷ್ಟಕವರ್ಗವನ್ನು ಏಳು ಗ್ರಹಗಳು ಮತ್ತು ಲಗ್ನಕ್ಕೆ ಪರಾಶರರ ನಿಯಮಗಳ ಪ್ರಕಾರ ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ. ಸರ್ವಾಷ್ಟಕವರ್ಗದಲ್ಲಿ ಏಳು ಗ್ರಹಗಳ ಸಾಲುಗಳನ್ನು ರಾಶಿವಾರು ಸೇರಿಸಲಾಗುತ್ತದೆ. ಎಲ್ಲ ರಾಶಿಗಳ ಒಟ್ಟು 337 ಬಿಂದುಗಳು.',
      },
      dasha: {
        title: 'ವಿಂಶೋತ್ತರಿ ದಶಾ',
        detail: 'ಜನ್ಮ ನಕ್ಷತ್ರವು ಮೊದಲ ಮಹಾದಶೆಯನ್ನು ನಿರ್ಧರಿಸುತ್ತದೆ. ಜನನದ ಸಮಯದಲ್ಲಿ ನಕ್ಷತ್ರದಲ್ಲಿ ಉಳಿದ ಭಾಗದಿಂದ ಆ ಮಹಾದಶೆಯ ಶೇಷವನ್ನು ಲೆಕ್ಕ ಹಾಕಲಾಗುತ್ತದೆ. ದಶಾ ಮತ್ತು ಭುಕ್ತಿಯ ದಿನಾಂಕಗಳಿಗೆ ಚಂದ್ರನ ಪೂರ್ಣ ನಿಖರತೆಯ ರೇಖಾಂಶ ಮತ್ತು 365.25 ದಿನಗಳ ವರ್ಷವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
      },
      validation: {
        title: 'ಲೆಕ್ಕಾಚಾರಗಳ ಪರಿಶೀಲನೆ',
        detail: 'ಈ ಕೋಷ್ಟಕದಲ್ಲಿ ಸ್ವತಂತ್ರ ಗ್ರಹಸ್ಥಿತಿಯ ದಾಖಲೆಗಳು ಮತ್ತು ಪಂಚಾಂಗಗಳೊಂದಿಗೆ ಹೋಲಿಸಿದ ಆಯ್ದ ಫಲಿತಾಂಶಗಳಿವೆ. ಶಾಸ್ತ್ರೀಯ ನಿಯಮಗಳನ್ನು ಲೆಕ್ಕ ಹಾಕಿ ತೋರಿಸಿದ ಉದಾಹರಣೆಗಳು ಮತ್ತು ಪರೀಕ್ಷೆಗಾಗಿ ಸಿದ್ಧಪಡಿಸಿದ ಕುಂಡಲಿಗಳಿಂದಲೂ ಪರಿಶೀಲಿಸುತ್ತೇವೆ.',
      },
    },
    sources: {
      astronomyEngine: 'Astronomy Engine ಉಲ್ಲೇಖ', chitra: 'Swiss Ephemeris ದಾಖಲೆಗಳು', horizon: 'ಅಮೆರಿಕದ ನೌಕಾ ವೀಕ್ಷಣಾಲಯದ ಉದಯಾಸ್ತ ವ್ಯಾಖ್ಯಾನಗಳು',
      panchanga: 'ಭಾರತೀಯ ಹವಾಮಾನ ಇಲಾಖೆಯ ರಾಷ್ಟ್ರೀಯ ಪಂಚಾಂಗದ ಲೆಕ್ಕಾಚಾರದ ಟಿಪ್ಪಣಿಗಳು', vargas: 'ಬೃಹತ್ ಪರಾಶರ ಹೋರಾ ಶಾಸ್ತ್ರ, ಅಧ್ಯಾಯ 6',
      mandi: 'ಸಂಜಯ್ ರಥ್, ವೈದಿಕ ಜ್ಯೋತಿಷ್ಯದ ಪರಿಚಯ', ashtakavarga: 'ಬೃಹತ್ ಪರಾಶರ ಹೋರಾ ಶಾಸ್ತ್ರ, ಅಧ್ಯಾಯ 66',
      dasha: 'ಬೃಹತ್ ಪರಾಶರ ಹೋರಾ ಶಾಸ್ತ್ರ, ಅಧ್ಯಾಯ 46', validation: 'ಕುಂಡಲಿ ಕಿಟ್‌ನ ಲೆಕ್ಕಾಚಾರದ ಪರಿಶೀಲನಾ ಟಿಪ್ಪಣಿಗಳು',
    },
  },
  hi: {
    intro: 'जानें कि कुंडली किट कुंडली और पंचांग की गणना कैसे करता है और परिणामों की जाँच किन स्रोतों से करता है।',
    opensInNewTab: 'नए टैब में खुलता है',
    sections: {
      positions: {
        title: 'ग्रह स्थिति और अयनांश',
        detail: 'निरयन कुंडली के लिए Astronomy Engine से प्राप्त भूकेन्द्रीय ज्यामितीय देशांतर इस्तेमाल होते हैं। डिफ़ॉल्ट अयनांश एन. सी. लाहिरी है। आप चित्रा तारे स्पाइका को तुला के 0° पर रखने वाला ट्रू लाहिरी (चित्रपक्ष) या बी. वी. रामन अयनांश चुन सकते हैं या अपना संशोधन लगा सकते हैं। राहु के लिए चंद्रमा का माध्य आरोही पात लिया जाता है। केतु उससे 180° विपरीत होता है। ग्रह स्थिति पृष्ठ किसी ग्रह को तब वक्री दिखाता है जब उसका देशांतर घट रहा हो, और मंगल, बुध, गुरु, शुक्र या शनि को तब अस्त दिखाता है जब वह सूर्य से शास्त्रीय सीमा के भीतर हो: क्रमशः 17°, 14°, 11°, 10° और 15°। वक्री बुध और शुक्र के लिए 12° और 8° लिए जाते हैं। ग्रहण Astronomy Engine की ग्रहण खोज से लिए जाते हैं। ग्रहण पृष्ठ अधिकतम ग्रहण के समय सूर्य या चंद्रमा की राशि और नक्षत्र बताता है, और ग्रहण को तभी दिखाई देने वाला मानता है जब वह पिंड आपके स्थान पर क्षितिज के ऊपर हो।',
      },
      timing: {
        title: 'स्थानीय समय, सूर्योदय और जन्म समय',
        detail: 'दर्ज स्थानीय तिथि और समय को चुने हुए समय क्षेत्र या निश्चित समयांतर से UTC में बदला जाता है। सामान्य सूर्योदय और सूर्यास्त में सूर्य के ऊपरी किनारे और मानक वायुमंडलीय अपवर्तन का उपयोग होता है। रिपोर्ट में कैलेंडर का वार दिखता है, जो आधी रात को बदलता है; वैदिक वार अलग होने पर वह भी दिखाया जाता है। होरा, काल, मांदि और जन्म घटी की गिनती सूर्य के ज्यामितीय केंद्र के क्षितिज पार करने से होती है। सूर्योदय से पहले जन्म होने पर पिछला सूर्योदय लिया जाता है। एक घटी 24 मिनट और एक विघटी 24 सेकंड की है। विष और अमृत घटी हर नक्षत्र में एक निश्चित बिंदु से शुरू होती हैं और नक्षत्र के साठ में से चार भाग तक रहती हैं। महाकाल होरा स्थानीय माध्य सौर समय के 06:00 बजे और महाकाल स्थानीय घड़ी के 06:00 बजे शुरू होता है।',
      },
      panchanga: {
        title: 'सूर्योदय और जन्म का पंचांग',
        detail: 'तिथि और करण के लिए चंद्रमा और सूर्य के ज्यामितीय देशांतर का अंतर क्रमशः 12° और 6° के चरणों में लिया जाता है। नक्षत्र चंद्रमा के निरयन देशांतर से और योग सूर्य तथा चंद्रमा के निरयन देशांतरों के योग से निकलता है। कैलेंडर स्थानीय सूर्योदय की तिथि दिखाता है। जिस दिन सूर्योदय न हो, उस दिन की शुरुआत की तिथि दिखाई जाती है। जन्म रिपोर्ट में जन्म के क्षण के मानों के साथ सूर्योदय की तिथि, नक्षत्र, योग और करण अलग से दिखते हैं। अमांत चंद्र मास अमावस्या के अंत में शुरू होता है।',
      },
      charts: {
        title: 'भाव और वर्ग कुंडलियाँ',
        detail: 'राशि कुंडली में ग्रह अपनी निरयन राशि में दिखते हैं। भाव चलित के लिए लग्न, मध्य आकाश और उनके विपरीत बिंदुओं के बीच के चापों को तीन बराबर भागों में बाँटकर भाव मध्य निकाले जाते हैं। एक भाव की सीमा पास के दो भाव मध्यों के बीच में होती है। वर्ग कुंडलियाँ पूर्ण परिशुद्धता वाले निरयन देशांतर से बनती हैं।',
      },
      mandi: {
        title: 'मांदि',
        detail: 'दिन या रात की अवधि आठ बराबर भागों में बाँटी जाती है। शनि के भाग के मध्य में उदित निरयन लग्न मांदि है। इसके लिए वैदिक वार और ज्यामितीय सूर्योदय व सूर्यास्त लिए जाते हैं।',
      },
      ashtakavarga: {
        title: 'अष्टकवर्ग',
        detail: 'शोधन से पहले के अष्टकवर्ग के लिए सात ग्रहों और लग्न पर पराशर के योगदान नियम लागू होते हैं। सर्वाष्टकवर्ग में सातों ग्रहों की पंक्तियाँ राशिवार जुड़ती हैं। सभी राशियों में कुल 337 बिंदु होते हैं।',
      },
      dasha: {
        title: 'विंशोत्तरी दशा',
        detail: 'जन्म नक्षत्र से पहली महादशा तय होती है। जन्म के समय उस नक्षत्र का बचा हुआ अंश महादशा का शेष तय करता है। दशा और भुक्ति की तारीखों के लिए चंद्रमा के पूर्ण परिशुद्धता वाले देशांतर और 365.25 दिन के वर्ष का उपयोग होता है।',
      },
      validation: {
        title: 'गणनाओं की जाँच',
        detail: 'इस तालिका में स्वतंत्र ग्रह-सारिणियों और पंचांगों से की गई तुलना के चुने हुए परिणाम हैं। हम शास्त्रीय नियमों की जाँच हल किए गए उदाहरणों और परीक्षण के लिए बनाई गई कुंडलियों से भी करते हैं।',
      },
    },
    sources: {
      astronomyEngine: 'Astronomy Engine संदर्भ', chitra: 'Swiss Ephemeris दस्तावेज़', horizon: 'अमेरिकी नौसेना वेधशाला की उदय और अस्त की परिभाषाएँ',
      panchanga: 'भारतीय मौसम विज्ञान विभाग के राष्ट्रीय पंचांग की गणना विधि', vargas: 'बृहत् पाराशर होरा शास्त्र, अध्याय 6',
      mandi: 'संजय रथ, वैदिक ज्योतिष का परिचय', ashtakavarga: 'बृहत् पाराशर होरा शास्त्र, अध्याय 66',
      dasha: 'बृहत् पाराशर होरा शास्त्र, अध्याय 46', validation: 'कुंडली किट के गणना सत्यापन नोट',
    },
  },
}
