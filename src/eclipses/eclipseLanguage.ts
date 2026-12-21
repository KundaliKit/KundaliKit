import type { EclipseContactId, EclipseType } from '../astro/eclipses.ts'
import type { Language } from '../shared/language.ts'

interface EclipseCopy {
  title: string
  previousYear: string
  nextYear: string
  thisYear: string
  solar: string
  lunar: string
  types: Record<EclipseType, string>
  visible: string
  partlyVisible: string
  notVisible: string
  next: string
  completed: string
  filterLabel: string
  visibleOnly: string
  showAll: string
  hidden: (count: string) => string
  noneHere: (place: string, year: string) => string
  summary: (year: string, total: string, solar: string, lunar: string, visible: string) => string
  rashi: string
  coverSun: string
  coverMoon: string
  worldwide: string
  worldwideTime: (time: string) => string
  timings: (place: string) => string
  belowHorizon: string
  note: (zone: string) => string
  contacts: Record<EclipseContactId | 'annularBegin' | 'annularEnd', string>
}

export const eclipseMessages: Record<Language, EclipseCopy> = {
  en: {
    title: 'Eclipses', previousYear: 'Previous Year', nextYear: 'Next Year', thisYear: 'This Year',
    solar: 'Solar Eclipse', lunar: 'Lunar Eclipse',
    types: { total: 'Total', annular: 'Annular', partial: 'Partial', penumbral: 'Penumbral' },
    visible: 'Visible here', partlyVisible: 'Partly visible here', notVisible: 'Not visible here', next: 'Next', completed: 'Completed',
    filterLabel: 'Eclipses to show', visibleOnly: 'Visible here', showAll: 'All eclipses',
    hidden: count => `${count} more not shown: not visible here, or only penumbral.`,
    noneHere: (place, year) => `No eclipse is visible from ${place} in ${year}.`,
    summary: (year, total, solar, lunar, visible) => `${total} eclipses in ${year}: ${solar} solar · ${lunar} lunar · ${visible} visible here`,
    rashi: 'Rashi', coverSun: 'Sun covered here', coverMoon: 'Moon inside the umbra', worldwide: 'Worldwide',
    worldwideTime: time => `${time} (greatest eclipse worldwide)`,
    timings: place => `Timings at ${place}`, belowHorizon: 'below the horizon',
    note: zone => `Times are in ${zone}. Sparsha, Madhya and Moksha are the first contact, middle and last contact. Visible means the Sun or Moon stays above the horizon from the first to the last contact; partly visible means it rises or sets in between. For a partial or total lunar eclipse only the dark umbral phase, from Sparsha to Moksha, counts, because the faint penumbral phase cannot be seen; penumbral eclipses are not counted as grahana. A solar eclipse shows the time of greatest eclipse here, and “Sun covered here” is the largest part of the Sun hidden while it is above the horizon.`,
    contacts: {
      penumbralBegin: 'Penumbral eclipse begins', penumbralEnd: 'Penumbral eclipse ends',
      partialBegin: 'Partial eclipse begins (Sparsha)', partialEnd: 'Partial eclipse ends (Moksha)',
      totalBegin: 'Totality begins', totalEnd: 'Totality ends', annularBegin: 'Annular phase begins', annularEnd: 'Annular phase ends',
      peak: 'Greatest eclipse (Madhya)',
    },
  },
  hi: {
    title: 'ग्रहण', previousYear: 'पिछला वर्ष', nextYear: 'अगला वर्ष', thisYear: 'इस वर्ष',
    solar: 'सूर्य ग्रहण', lunar: 'चंद्र ग्रहण',
    types: { total: 'पूर्ण', annular: 'वलयाकार', partial: 'आंशिक', penumbral: 'उपछाया' },
    visible: 'यहाँ दिखाई देगा', partlyVisible: 'यहाँ आंशिक रूप से दिखाई देगा', notVisible: 'यहाँ दिखाई नहीं देगा', next: 'अगला', completed: 'समाप्त',
    filterLabel: 'दिखाए जाने वाले ग्रहण', visibleOnly: 'यहाँ दिखाई देने वाले', showAll: 'सभी ग्रहण',
    hidden: count => `${count} और ग्रहण नहीं दिखाए गए: यहाँ दिखाई नहीं देते, या केवल उपछाया हैं।`,
    noneHere: (place, year) => `${year} में ${place} से कोई ग्रहण दिखाई नहीं देगा।`,
    summary: (year, total, solar, lunar, visible) => `${year} में ${total} ग्रहण: ${solar} सूर्य · ${lunar} चंद्र · ${visible} यहाँ दिखाई देंगे`,
    rashi: 'राशि', coverSun: 'यहाँ ढका सूर्य', coverMoon: 'छाया में चंद्रमा', worldwide: 'विश्वभर में',
    worldwideTime: time => `${time} (विश्वभर में अधिकतम ग्रहण)`,
    timings: place => `${place} में समय`, belowHorizon: 'क्षितिज के नीचे',
    note: zone => `समय ${zone} में हैं। स्पर्श, मध्य और मोक्ष पहला स्पर्श, मध्य और अंतिम स्पर्श हैं। दिखाई देने का अर्थ है कि पहले से अंतिम स्पर्श तक सूर्य या चंद्रमा क्षितिज के ऊपर रहे; आंशिक रूप से दिखाई देने का अर्थ है कि वह बीच में उदय या अस्त होता है। आंशिक या पूर्ण चंद्र ग्रहण में केवल स्पर्श से मोक्ष तक की गहरी छाया वाली अवस्था गिनी जाती है, क्योंकि हल्की उपछाया अवस्था दिखाई नहीं देती; उपछाया ग्रहण ग्रहण नहीं माने जाते। सूर्य ग्रहण में यहाँ के अधिकतम ग्रहण का समय दिखता है, और “यहाँ ढका सूर्य” क्षितिज के ऊपर रहते हुए सूर्य का सबसे अधिक ढका भाग है।`,
    contacts: {
      penumbralBegin: 'उपछाया ग्रहण आरंभ', penumbralEnd: 'उपछाया ग्रहण समाप्त',
      partialBegin: 'आंशिक ग्रहण आरंभ (स्पर्श)', partialEnd: 'आंशिक ग्रहण समाप्त (मोक्ष)',
      totalBegin: 'पूर्णता आरंभ', totalEnd: 'पूर्णता समाप्त', annularBegin: 'वलय अवस्था आरंभ', annularEnd: 'वलय अवस्था समाप्त',
      peak: 'अधिकतम ग्रहण (मध्य)',
    },
  },
  kn: {
    title: 'ಗ್ರಹಣಗಳು', previousYear: 'ಹಿಂದಿನ ವರ್ಷ', nextYear: 'ಮುಂದಿನ ವರ್ಷ', thisYear: 'ಈ ವರ್ಷ',
    solar: 'ಸೂರ್ಯ ಗ್ರಹಣ', lunar: 'ಚಂದ್ರ ಗ್ರಹಣ',
    types: { total: 'ಪೂರ್ಣ', annular: 'ಕಂಕಣ', partial: 'ಭಾಗಶಃ', penumbral: 'ಉಪಛಾಯಾ' },
    visible: 'ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ', partlyVisible: 'ಇಲ್ಲಿ ಭಾಗಶಃ ಕಾಣಿಸುತ್ತದೆ', notVisible: 'ಇಲ್ಲಿ ಕಾಣಿಸುವುದಿಲ್ಲ', next: 'ಮುಂದಿನದು', completed: 'ಮುಗಿದಿದೆ',
    filterLabel: 'ತೋರಿಸಬೇಕಾದ ಗ್ರಹಣಗಳು', visibleOnly: 'ಇಲ್ಲಿ ಕಾಣಿಸುವುದು', showAll: 'ಎಲ್ಲಾ ಗ್ರಹಣಗಳು',
    hidden: count => `ಇನ್ನೂ ${count} ಗ್ರಹಣಗಳನ್ನು ತೋರಿಸಿಲ್ಲ: ಇಲ್ಲಿ ಕಾಣಿಸುವುದಿಲ್ಲ ಅಥವಾ ಕೇವಲ ಉಪಛಾಯಾ.`,
    noneHere: (place, year) => `${year}ರಲ್ಲಿ ${place} ದಿಂದ ಯಾವುದೇ ಗ್ರಹಣ ಕಾಣಿಸುವುದಿಲ್ಲ.`,
    summary: (year, total, solar, lunar, visible) => `${year}ರಲ್ಲಿ ${total} ಗ್ರಹಣಗಳು: ${solar} ಸೂರ್ಯ · ${lunar} ಚಂದ್ರ · ${visible} ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ`,
    rashi: 'ರಾಶಿ', coverSun: 'ಇಲ್ಲಿ ಆವರಿಸಿದ ಸೂರ್ಯ', coverMoon: 'ನೆರಳಿನಲ್ಲಿರುವ ಚಂದ್ರ', worldwide: 'ವಿಶ್ವದಾದ್ಯಂತ',
    worldwideTime: time => `${time} (ವಿಶ್ವದಾದ್ಯಂತ ಗರಿಷ್ಠ ಗ್ರಹಣ)`,
    timings: place => `${place} ದಲ್ಲಿ ಸಮಯ`, belowHorizon: 'ದಿಗಂತದ ಕೆಳಗೆ',
    note: zone => `ಸಮಯಗಳು ${zone} ಪ್ರಕಾರ. ಸ್ಪರ್ಶ, ಮಧ್ಯ ಮತ್ತು ಮೋಕ್ಷ ಎಂದರೆ ಮೊದಲ ಸ್ಪರ್ಶ, ಮಧ್ಯ ಮತ್ತು ಕೊನೆಯ ಸ್ಪರ್ಶ. ಕಾಣಿಸುತ್ತದೆ ಎಂದರೆ ಮೊದಲ ಸ್ಪರ್ಶದಿಂದ ಕೊನೆಯ ಸ್ಪರ್ಶದವರೆಗೆ ಸೂರ್ಯ ಅಥವಾ ಚಂದ್ರ ದಿಗಂತದ ಮೇಲೆ ಇರುತ್ತಾರೆ; ಭಾಗಶಃ ಕಾಣಿಸುತ್ತದೆ ಎಂದರೆ ಅವರು ನಡುವೆ ಉದಯಿಸುತ್ತಾರೆ ಅಥವಾ ಅಸ್ತಮಿಸುತ್ತಾರೆ. ಭಾಗಶಃ ಅಥವಾ ಪೂರ್ಣ ಚಂದ್ರ ಗ್ರಹಣದಲ್ಲಿ ಸ್ಪರ್ಶದಿಂದ ಮೋಕ್ಷದವರೆಗಿನ ಗಾಢ ನೆರಳಿನ ಹಂತವನ್ನು ಮಾತ್ರ ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ, ಏಕೆಂದರೆ ಮಸುಕಾದ ಉಪಛಾಯಾ ಹಂತ ಕಣ್ಣಿಗೆ ಕಾಣುವುದಿಲ್ಲ; ಉಪಛಾಯಾ ಗ್ರಹಣಗಳನ್ನು ಗ್ರಹಣವೆಂದು ಪರಿಗಣಿಸಲಾಗುವುದಿಲ್ಲ. ಸೂರ್ಯ ಗ್ರಹಣಕ್ಕೆ ಇಲ್ಲಿನ ಗರಿಷ್ಠ ಗ್ರಹಣದ ಸಮಯವನ್ನು ತೋರಿಸಲಾಗುತ್ತದೆ; “ಇಲ್ಲಿ ಆವರಿಸಿದ ಸೂರ್ಯ” ಎಂದರೆ ಸೂರ್ಯ ದಿಗಂತದ ಮೇಲಿರುವಾಗ ಆವರಿಸಿದ ಅತಿ ಹೆಚ್ಚು ಭಾಗ.`,
    contacts: {
      penumbralBegin: 'ಉಪಛಾಯಾ ಗ್ರಹಣ ಆರಂಭ', penumbralEnd: 'ಉಪಛಾಯಾ ಗ್ರಹಣ ಅಂತ್ಯ',
      partialBegin: 'ಭಾಗಶಃ ಗ್ರಹಣ ಆರಂಭ (ಸ್ಪರ್ಶ)', partialEnd: 'ಭಾಗಶಃ ಗ್ರಹಣ ಅಂತ್ಯ (ಮೋಕ್ಷ)',
      totalBegin: 'ಪೂರ್ಣತೆ ಆರಂಭ', totalEnd: 'ಪೂರ್ಣತೆ ಅಂತ್ಯ', annularBegin: 'ಕಂಕಣ ಸ್ಥಿತಿ ಆರಂಭ', annularEnd: 'ಕಂಕಣ ಸ್ಥಿತಿ ಅಂತ್ಯ',
      peak: 'ಗರಿಷ್ಠ ಗ್ರಹಣ (ಮಧ್ಯ)',
    },
  },
}
