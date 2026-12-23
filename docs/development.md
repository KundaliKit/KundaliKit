# Development and deployment

## Project structure

- `src/astro/` contains calculations and time-zone handling.
- `src/calculator/`, `src/calendar/`, `src/settings/`, `src/report/`, and `src/sky/` contain the corresponding UI features.
- `src/shared/` contains shared formatting and translations. `src/styles/` contains the main, theme, and print styles.
- `test/` contains automated tests and reference fixtures.

## Development checks

Run `npm run typecheck` to check TypeScript without building. `npm run build` checks TypeScript and writes the production site to `dist/`. Use `npm run preview` to serve that build locally.

`npm test` runs regression tests, reference checks, and classical worked examples. Use `npm run eval:calculations -- --json` to see each expected and actual reference value. [Calculation validation](calculation-validation.md)

## CLI options and output

Run `npm run --silent cli -- --help` for command syntax, or add `--help` after a command for its options. For programmatic discovery, run `npm run --silent cli -- commands`. The catalog lists the available command forms, their required and optional flags, and the flag types. Each form is an alternative invocation. Use `--compact` to emit one JSON line with the same fields as the default output.

Commands that take a local time accept `--time 13:30` or `--time "1:30 PM"`, with optional seconds. If the local time occurs twice, use `--disambiguation earlier` or `--disambiguation later`. Clock times skipped by a change in UTC offset produce an error. Both `horoscope` and `panchanga` accept `--place`. A horoscope also accepts `--name`, `--sex male|female`, `--father`, `--mother`, and `--gotra`.

Commands with an `--ayanamsa` option default to N. C. Lahiri. Choose `--ayanamsa true-lahiri` or `--ayanamsa raman` for another base, and use `--correction-arcseconds` to apply a signed correction. `--lang en|kn|hi` selects the language for help and input messages. The JSON format is the same in all three languages.

The local `input.time` uses 24-hour notation, and ISO timestamps use UTC. Civil birth weekdays use ISO numbering (Monday = 1). The Vedic weekday counts Sunday as 0 and follows the preceding sunrise. Signs and chart cells count from 0 (Aries). Tithis, nakshatras, and yogas also use zero-based indices. [Display names](../src/shared/language.ts)

- **`horoscope`** returns planetary positions, divisional placements, Bhava Chalit, Ashtakavarga, Vimshottari periods, and birth Panchanga. `bhavaChart` cells are zero-based house indices. To place them in sign cells as the web chart does, count from the Ascendant sign. `ashtakavarga` contains the seven planetary `rows`, their combined `totals`, and separate `ascendantScores`. All scores run from Aries through Pisces. Each `upagrahas` entry includes its placement and reference instant. `mandi` repeats the Mandi entry or is `null` when the required solar crossings are unavailable. Use `--pratyantars` to include Pratyantardashas under each Bhukti.
- **Dasha schedules** use `dashas` for Vimshottari and `ashtottariDashas` for conditional Ashtottari. Both use `subperiods` for Bhuktis and ISO timestamps for their boundaries. `ashtottariDashas` is `null` when the Rahu condition is unmet. `--pratyantars` adds a third level to Vimshottari. [Calculation conventions](calculation-validation.md#calculation-conventions)
- **Birth timing fields** include `birthPanchanga.janmaGhatis` from geometric sunrise, `birthPanchanga.ayana` and `birthPanchanga.ritu`, `birthSiderealTiming` for nakshatra and yoga, and `birthPhaseTiming` for tithi and karana. Ayana is numbered from Uttarayana (0) and Ritu from Vasanta (0). Each phase entry reports the sunrise value and lists in `changes` all transitions from geometric sunrise through birth, or the next transition if the sunrise value still holds. `change` is the last listed transition. `nakshatraSpan` gives the start and end of the birth nakshatra. The `vishaGhati` and `amritaGhati` arrays include windows that start between the birth's reference sunrise and the next geometric sunrise, plus any window containing the birth.
- **`panchanga`** returns phases for the entered time, rise and set events and `geometricSunrises` for the local date, and `ghatiTiming` with the reference sunrise and elapsed ghatis when available.
- **`daily-panchanga`** adds a day timeline for tithi, nakshatra, pada, yoga, and karana, plus Brahma Muhurta, Abhijit, Rahu Kala, Yamaganda, and Gulika Kala. The `moment` also includes lunar calendar and era values, planetary placements and combustion, Ayana, Ritu, and Moon illumination. With `--date` alone, it samples at local noon or the first available instant if noon falls outside that date. Use `--date` with `--time` to sample explicitly or `--now` for the current instant. A skipped date has no `moment` or timeline intervals. Numeric `start` and `end` boundaries are Unix epoch milliseconds.
- **Daily apparent Ghati readings** are in `daily-panchanga` under `apparentGhatis`. `dinamana` gives the daylight reading and its sunrise and sunset. `periods` follows `day.periods` in order and gives each period's reference apparent sunrise and Ghati, Vighati, and Vipala at both ends. Pre-dawn periods use the previous civil date's last apparent sunrise. A reading is `null` when the required crossings are unavailable.
- **`calendar`** returns tithi intervals, Moon phase, and rise and set events for each date in the selected month.
- **`eclipses`** lists eclipses for the calendar year in the selected time zone. Each record includes the type, worldwide `peak`, the eclipsed body's sidereal sign and nakshatra, local visibility, and contact times. The `peak` contact gives the local greatest-eclipse time when available. Each contact includes its `geometricSunrise` and `ghatiReading`, or `null` when the reference sunrise is unavailable. Partial and total lunar eclipses include `lunarDetails` with Sparsha and Moksha angles in degrees from celestial north toward east, the duration in milliseconds, totality duration when applicable, the contact nakshatras, the lunar node, and Panchanga at the sunrise preceding Sparsha when available. `lunarDetails` is `null` for solar and penumbral eclipses. For a solar eclipse, `obscuration` is the largest fraction of the Sun's disc covered while the Sun is above the horizon at that location. Use `--visible-only` to apply the app's local visibility filter.
- **`vedic-clock`** returns the day containing the sampled instant. It uses geometric sunrise for the Ghati reading and Hora segments, and apparent sunrise and sunset for muhurtas and daily periods. Use `--now`, `--date` for the same day sample as `daily-panchanga`, or `--date` with `--time`. Clock and segment boundary numbers are Unix epoch milliseconds. `clock` is `null` when the required solar events are unavailable.
- **`ghati`** converts a local date and time or `--now` to a Ghati, Vighati, and Vipala reading from the preceding geometric sunrise. To convert back, pass the returned `sunriseDate` with `--date` and the reading with `--ghati`, `--vighati`, and `--vipala`. Vighati and Vipala are optional and accept values from 0 to 59. Both default to zero. The result gives the exact UTC instant and local time with offset. A reading from before dawn can convert back to the following civil date.
- **`sky`** defaults to local sky data. Use `--view zodiac` for zodiac positions or `--view system` for heliocentric positions in astronomical units. Add `--orbits` to `--view system` for the orbit paths used by Sky Explorer. Compare any two instants by calling `sky` twice with the same location and ayanamsa.
- **`outlook`** takes a birth date, time, and coordinates, plus a start month (`--from YYYY-MM`) at or after the birth month. Use `--months` to request 1 to 24 months. The default is 12. All layers are enabled by default. Pass `--layers` with a comma-separated subset of `promise,period,transit,vedha,ashtakavarga` or `none`. Add `--drivers` for each month's overall and per-area score contributions. [Monthly outlook rules](outlook.md)
- **`timezone`** resolves the zone for the coordinates or applies `--time-zone` and still returns the suggested zone. Provide both `--date` and `--time` to get the UTC instant and offset in `moment`.

```sh
npm run --silent cli -- daily-panchanga --date 2026-12-18 --lat 12.97 --lon 77.59
npm run --silent cli -- vedic-clock --now --lat 12.97 --lon 77.59
npm run --silent cli -- ghati --date 2026-12-18 --ghati 10 --vighati 12 --vipala 30 --lat 12.97 --lon 77.59
npm run --silent cli -- horoscope --date 2000-01-01 --time 13:30 --lat 12.97 --lon 77.59 > horoscope.json
```

### Live Rashi Chakra

`daily-panchanga` returns the home wheel in `chakra` at the sampled instant, or `null` on a skipped date. The `rising` object gives the local Lagna sign and sidereal longitude. Each of the nine `planets` includes its ID, longitude, sign, retrograde flag, nakshatra, pada and whole-sign `houseFromRising`. Signs and nakshatras start at 0. Padas and houses start at 1.

`chakra.next` gives the next `rising`, `moonSign` and `nakshatra` changes strictly after the sample, including changes beyond local midnight. Each has a UTC `instant` and the new zero-based `phase` index, or is `null` if no change was found. The wheel uses the selected location and ayanamsa and requires no birth data.

### Outlook animation frames

Use `outlook --at` to get a single Rashi Motion frame alongside the monthly readings. Supply an ISO timestamp with a UTC offset or `Z` inside the requested months in the birthplace time zone. For example

```sh
npm run --silent cli -- outlook --date 1990-05-17 --time 08:30 --lat 12.9716 --lon 77.5946 --from 2026-12 --months 1 --at 2026-12-23T12:00:00+05:30
```

The optional `frame` contains the UTC `instant`, `birthLagna` and `birthMoon` sign indices, the current `rising` sign and longitude, and nine `planets`. Each includes `id`, `longitude`, `sign`, `retrograde`, `houseFromLagna`, `houseFromMoon` and `houseFromRising`. Signs start at 0 for Aries. Longitudes are sidereal degrees from Aries. The three whole-sign house counts start at 1 from the birth Lagna, birth Moon and current Lagna respectively.

## Local CLI profiles

A profile stores reusable places, a default place, the CLI message language, and an ayanamsa with an optional correction. Birth dates, times, and report details stay in each command. The CLI loads a profile only when you pass `--profile FILE`.

Create a UTF-8 JSON file such as `defaults.json`.

```json
{
  "schemaVersion": 1,
  "language": "en",
  "ayanamsa": "lahiri",
  "defaultPlace": "Bengaluru",
  "places": [
    { "place": "Bengaluru", "latitude": 12.97, "longitude": 77.59, "timeZone": "Asia/Kolkata" },
    { "place": "Mysuru", "latitude": 12.30, "longitude": 76.64 }
  ]
}
```

`schemaVersion` and `places` are required. Use `"places": []` for a preferences-only profile. Place names must be unique and are matched exactly. Coordinates accept decimal numbers or strings. You can use the array from the web app's places export as the `places` value. Omit `timeZone` to infer it from coordinates, or set it to an IANA zone or fixed UTC offset.

```sh
npm run --silent cli -- profile --profile kundali-profile.json --write defaults.json
npm run --silent cli -- profile --profile kundali-profile.json
npm run --silent cli -- daily-panchanga --profile kundali-profile.json --date 2026-12-18
npm run --silent cli -- vedic-clock --profile kundali-profile.json --saved-place Mysuru --now
```

`profile --write FILE` validates and replaces the full profile. Use `--write -` to supply UTF-8 JSON on stdin. Reading and saving both return the profile document, so an agent can read it, edit it, and write it back. A failed validation leaves the saved profile intact.

Explicit `--lat` and `--lon` take precedence over the profile's default place. Choose either coordinates or `--saved-place` for a call. `--time-zone` and `--lang` override the saved values for that call. Add `correctionArcseconds` as a number to store a custom ayanamsa correction. An explicit `--ayanamsa` selects a fresh base, and `--correction-arcseconds` applies a correction to the effective base for that call.

## Website deployment

The **Publish website** GitHub Actions workflow tests and builds the `main` branch, then publishes `dist/` to the `main` branch of the organization’s GitHub Pages repository. GitHub Pages serves the site at `https://<organization>.github.io/`. The workflow authenticates with the `PAGES_DEPLOY_KEY` Actions secret. Its matching public key has write access to the Pages repository.

The production build includes a web app manifest, a service worker, and an inventory of offline assets. The worker caches the app shell, lazy-loaded features, fonts, and images before the app reports that it is ready for offline use. It reuses files with matching checksums across releases. The open app checks `version.json` at most once per 24 hours and offers **Refresh** after the new release is cached. Recent hashed assets are retained on the host for 24 hours to support cached pages during deployments.
