# Kundali Kit

Kundali Kit generates Vedic birth horoscopes and Panchanga reports from a date, local time, and place. Enter coordinates to suggest a time zone, or provide your own. Reports are calculated in the browser. Preferences and saved places use browser storage.

## Supported features

- **Horoscope** with birth details, planetary positions, South and North Indian Kundali layouts, Bhava Chalit, eight divisional Kundalis, Ashtakavarga, and Vimshottari Dasha and Bhukti dates.
- **Panchanga** with the lunar day (tithi), nakshatra and pada, yoga, karana, Moon sign, and local Sun and Moon rise and set times.
- **Panchanga Calendar** with lunar day time ranges, the lunar day at sunrise, and Moon phases.
- **True Lahiri / Chitrapaksha**, **B. V. Raman**, and custom ayanamsas. Supported dates span 1800–2199.
- **Sky Explorer** with solar system, zodiac, and local sky views.
- **English, Kannada, and Hindi** for the interface and printed reports.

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

## More documentation

- [Using the app](docs/user-guide.md)
- [Project structure and deployment](docs/development.md)

## License

Kundali Kit uses the MIT license. Bundled third-party assets retain their own license terms. [License](LICENSE)
