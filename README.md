# Kundali Kit

Kundali Kit is a React and TypeScript app for generating Vedic birth horoscopes and Panchanga reports in English, Kannada, and Devanagari. The horoscope includes eight divisional charts (D1, D3, D7, D9, D10, D12, D16, and D30), a Bhava Chalit chart, planetary and Bhava positions, Ashtakavarga, and Vimshottari Dasha with Bhukti dates. Choose South Indian or North Indian chart style in Settings. **Print** includes every section in the selected language and chart style.

## Run locally

Use Node.js 22.12 or newer. On Windows PowerShell, use `npm.cmd` if script execution is disabled.

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
```

Select **Generate for Now** to calculate the selected report for the current minute at your default saved place. Choose **Panchanga** from the report selector to calculate the weekday, tithi, nakshatra and pada, yoga, Moon sign, paksha, and karana for a date, local time, and location. The app calculates reports in the browser and keeps birth details in memory for the current page. Settings store the default language, digits, date format, ayanamsa, and saved places in browser storage.

## Project structure

- `src/astro/` contains calculations and time-zone handling.
- `src/calculator/`, `src/settings/`, `src/report/`, and `src/sky/` contain the corresponding UI features.
- `src/shared/` contains shared formatting and translations; `src/styles/` contains the main, theme, and print styles.
- `test/` contains automated tests and reference fixtures.

## Website deployment

The `Publish website` GitHub Actions workflow tests and builds the `main` branch, then publishes `dist/` to the `main` branch of the organization's `<organization>.github.io` repository. GitHub Pages serves that repository at `https://<organization>.github.io/`. The workflow authenticates with the `PAGES_DEPLOY_KEY` Actions secret, whose matching public key has write access to the Pages repository. Recent hashed assets are retained for 24 hours so cached pages can load during updates. The app checks for newer builds and prompts active users to refresh without discarding their work automatically.

## Sky explorer

Generate a horoscope or Panchanga and open **Sky explorer**. Select a body on the map or in the dropdown. The readout compares its placement at the selected time with its placement at the report time, using the report’s location and ayanamsa. The explorer is screen-only.

- **3D solar system** shows the Sun, Moon and planets through Saturn. Drag or use the arrow keys to rotate. Zoom in and use **Follow** to keep a body centred. **True distances** switches from compressed orbits and an enlarged Earth–Moon separation to proportional distances. The spheres are enlarged in both modes. The dashed line connects Earth to the selected body.
- **Zodiac** maps sidereal longitudes to twelve signs and 27 Nakshatras. The highlighted arc marks the selected Nakshatra. The dashed birth marker helps track movement. Rahu, Ketu and the Ascendant are available here.
- **Local sky** shows the geometric horizon at the birthplace with north at the top and east on the left. It projects J2000 star positions for the chosen instant, ignoring stellar proper motion, atmospheric refraction and daylight visibility.

Select the displayed time to jump to a local date. Drag the timeline, step in either direction, or play forward and backward. Each step advances the selected duration, with a day equal to 24 elapsed hours. **Birth** returns to the original instant and **Now** shows the current instant in the birth time zone.

The explorer uses [Astronomy Engine](https://github.com/cosinekitty/astronomy/tree/master/source/js) for planetary vectors and horizon coordinates. The star map uses a subset of XHIP and constellation lines from [D3-Celestial](https://github.com/ofrohn/d3-celestial#data). Planet textures come from [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Places and text entry

Use the place field to select a saved place or enter a name manually. Paste coordinates as a latitude, longitude pair. In Settings, you can add places, choose a default, and download the list as JSON.

The suggested time zone uses the coordinates, and the date determines its UTC offset. Override it with an IANA zone or a recorded UTC offset when the location is near a zone boundary, the historical zone differs, or a clock change makes the local time ambiguous.

The interface and reports use Unicode, with Noto Sans Kannada and Noto Sans Devanagari from Google Fonts. Use your device's keyboard to enter names and places in the desired script. Editing a selected place name clears its coordinates so a different location is not used by mistake.

## Calculation conventions

The calculator uses a sidereal ephemeris with Lahiri and B. V. Raman ayanamsa, Bhava midpoints and boundaries, divisional placements, and Ashtakavarga rules. D30 follows the Parashari Trimsamsa intervals for odd and even signs. [Trimsamsa reference](https://srath.com/jyoti%E1%B9%A3a/varga/trimsamsa-d-30-chart/)

Vimshottari periods use elapsed time from the birth instant, a 365.25-day year, and the full-precision sidereal Moon longitude. Each end is the next period’s start. Transition times are displayed in the birth time zone. The schedule completes the first major period that passes 100 years after birth. Panchanga decimal values describe the entered moment, and the weekday uses the local civil date. The supported years are 1800–2199.

The report accepts signed decimal coordinates and resolves the date and time to UTC using the selected zone. It keeps longitudes inside the zodiac and determines direct or retrograde motion across 0°. The Bhava chart assigns planets using the calculated house boundaries and keeps the axes ordered at polar latitudes.

## Accuracy and validation

Kundali Kit calculates the Sun, Moon, and planets with [Astronomy Engine](https://github.com/cosinekitty/astronomy). Across 84 independent JPL longitude comparisons, the largest difference was 0.164 arcminutes (about 10 arcseconds). Fourteen transitions from the IMD almanac agreed within 46 seconds in the sampled dates. Near a chart boundary, small differences in longitude or birth time can change a placement or a Dasha date.

- **`npm test`** runs regression tests, independent reference checks, and classical worked examples.
- **`npm run eval:calculations`** reports measured differences against NASA JPL Horizons, the India Meteorological Department’s Rashtriya Panchang, and Swiss Ephemeris. Add `-- --json` for individual results.

The tests use checked-in reference data and run offline. See [Calculation validation](docs/calculation-validation.md) for the sources, reference settings, tolerances, and measured results.
