# Kundali Kit

Kundali Kit generates Vedic birth horoscopes and Panchanga reports from a date, local time, and place. The web app and Node.js CLI run the same calculations locally (no personal info leaves your computer). The web app keeps preferences and saved places in browser storage.

## Supported features

- **Horoscope** with birth details, planetary positions, upagraha placement, South and North Indian Kundali layouts, Bhava Chalit, eight divisional Kundalis, Ashtakavarga, and Vimshottari Dasha and Bhukti dates.
- **Panchanga** with the lunar day (tithi), nakshatra and pada, yoga, karana, Moon sign, local Sun and Moon rise and set times, Rahu Kala, Yamaganda, Gulika Kala, Abhijit and Brahma muhurtas, and Ghati and Vighati counted from geometric sunrise.
- **Panchanga Calendar** with lunar day time ranges, the lunar day at sunrise, and Moon phases.
- **Ghati & Vighati** with a live clock for the default saved place and conversions based on geometric sunrise.
- **N. C. Lahiri** (default), **True Lahiri / Chitrapaksha**, **B. V. Raman**, and custom ayanamsas. Supported dates span 1800–2199.
- **Sky Explorer** with solar system, zodiac, and local sky views.
- **English, Kannada, and Devanagari** for the interface and printed reports.

## Calculation accuracy

The automated evaluation compares results with NASA JPL Horizons, Swiss Ephemeris, India’s Rashtriya Panchang, and the U.S. Naval Observatory. In the tested samples, the largest JPL longitude difference was about 10 arcseconds, and the largest difference across six Rashtriya Panchang tithi and karana transitions was 26 seconds. See the [reference data, conventions, and tolerances](docs/calculation-validation.md).

## Run and test

Use Node.js 22.12 or newer. On Windows PowerShell, use `npm.cmd` if script execution is disabled.

```sh
npm ci
npm run dev
npm test
npm run eval:calculations
npm run build
```

The tests and calculation evaluation use checked-in fixtures and run offline. The production build also checks TypeScript.

## Command line

After `npm ci`, run `npm run --silent cli -- --help` to list commands. In PowerShell, substitute `npm.cmd` if needed.

```sh
npm run --silent cli -- horoscope --date 2000-01-01 --time "1:30 PM" --lat 12.97 --lon 77.59 --time-zone Asia/Kolkata
npm run --silent cli -- panchanga --date 2000-01-01 --time 13:30 --lat 12.97 --lon 77.59
npm run --silent cli -- calendar --month 2000-01 --lat 12.97 --lon 77.59
npm run --silent cli -- eclipses --year 2026 --lat 12.97 --lon 77.59
npm run --silent cli -- sky --date 2000-01-01 --time 13:30 --lat 12.97 --lon 77.59 --view zodiac
```

- All commands take decimal coordinates and infer the time zone unless you supply an IANA zone or an offset such as `+05:30`. Enter local time in 24-hour notation (`--time 13:30`) or with an AM/PM suffix (`--time "1:30 PM"`). Seconds are optional in either format. When a local time occurs twice, supply `--disambiguation earlier` or `--disambiguation later` to choose an occurrence.
- `horoscope` returns planetary positions, upagrahas, divisional placements, Bhava Chalit, Ashtakavarga, Vimshottari periods, and birth Panchanga. `birthSiderealTiming` gives the `nakshatra` and `yoga` at geometric sunrise and their change around birth, plus the start and end of the birth nakshatra in `nakshatraSpan`. Each element there and in `birthPhaseTiming` has `changes`, listing every change from sunrise up to birth, or the next one if the sunrise value still holds; `change` is the last of these. The `vishaGhati` and `amritaGhati` arrays list the windows that start between the birth's geometric sunrise and the next, or contain the birth. Each entry in `upagrahas` includes its placement and reference instant. The `mandi` field also returns the Mandi entry, or `null` when the required solar crossings are unavailable. `panchanga` returns the phases at the selected time, rise/set events and `geometricSunrises` for the local date, and `ghatiTiming` with the reference sunrise and elapsed ghatis when available. Both accept `--place`, and `horoscope` also accepts `--name`.
- `calendar` returns each day's tithi intervals, Moon phase, and rise/set events. `eclipses --year YYYY` lists the solar and lunar eclipses of that calendar year in the place's time zone, each with its type, greatest-eclipse time, the sidereal sign and nakshatra of the eclipsed Sun or Moon, whether it is visible from the place, and the contact times there. For a solar eclipse, `obscuration` is the largest fraction of the Sun's disc covered while the Sun is above the horizon, which can be less than at the greatest eclipse. `sky` returns local sky data by default, or zodiac positions with `--view zodiac` and heliocentric positions in astronomical units with `--view system`.
- `horoscope`, `panchanga`, and `sky --view zodiac` use N. C. Lahiri by default. Use `--ayanamsa true-lahiri` or `--ayanamsa raman` to select another, or add a signed `--correction-arcseconds` to any base.
- Successful calculations write a single JSON result to stdout. The local `input.time` uses 24-hour notation and ISO timestamps use UTC. Birth weekdays use ISO numbering (Monday = 1). The Vedic weekday counts Sunday as 0 and follows the preceding sunrise. Signs and chart cells count from 0 (Aries), and tithis, nakshatras, and yogas also use zero-based indices. Display names are in [the shared language tables](src/shared/language.ts).
- Input errors go to stderr with a nonzero exit status. `--lang en|kn|hi` selects the help and input-message language. JSON field names and values use the same format in all three languages.

## More documentation

- [Using the app](docs/user-guide.md)
- [Project structure and deployment](docs/development.md)

## License

Kundali Kit uses the MIT license. Bundled third-party assets retain their own license terms. [License](LICENSE)
