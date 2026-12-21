# Kundali Kit

Kundali Kit generates Vedic birth horoscopes and Panchanga reports from a date, local time, and place. The web app and Node.js CLI use the same local calculations. The web app saves preferences and places in your browser. The CLI supports an opt-in local JSON profile for its preferences and places.

[Open Kundali Kit](https://kundalikit.github.io/)

## Features

- **Horoscope** with printable South and North Indian Kundalis, planetary and divisional placements, Bhava Chalit, Ashtakavarga, and Vimshottari Dasha. The experimental **Outlook** tab combines the birth chart, Dasha periods, and transits in a month-by-month view.
- **Panchanga and calendar** with tithi, nakshatra, yoga, karana, daily muhurtas, Moon phases, and local rise and set times.
- **Vedic Clock and Ghati & Vighati** for sunrise-based timekeeping and conversions.
- **Eclipses and Sky Explorer** with local eclipse visibility and contact times, plus interactive solar system, zodiac, and local sky views.

The app supports dates from 1800 through 2199 and displays reports in English, Kannada, or Devanagari. Choose N. C. Lahiri (default), True Lahiri / Chitrapaksha, B. V. Raman, or a custom ayanamsa.

## Run locally

Use Node.js 22.12 or newer. On Windows PowerShell, use `npm.cmd` if script execution is disabled.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Command line

After `npm ci`, use `--help` to see the commands or run `commands` to get a JSON catalog of accepted flags and command forms. Generate a horoscope with the local date, time, and decimal coordinates.

```sh
npm run --silent cli -- --help
npm run --silent cli -- commands
npm run --silent cli -- horoscope --date 2000-01-01 --time 13:30 --lat 12.97 --lon 77.59
```

| Command | Returns |
| --- | --- |
| `horoscope` | Birth chart, planetary placements, Dasha periods, and birth Panchanga |
| `panchanga` | Panchanga at a specific local time |
| `daily-panchanga` | Full daily timeline, muhurta periods, lunar calendar, and planetary positions |
| `calendar` | Daily tithis, Moon phases, and rise and set times for a month |
| `eclipses` | Solar and lunar eclipses for a year, with local visibility and contact times |
| `vedic-clock` | Sunrise-based clock, Horas, muhurtas, and current or selected segments |
| `ghati` | Convert between local clock time and Ghati, Vighati, and Vipala |
| `sky` | Local sky data, zodiac positions, or heliocentric positions and orbit paths |
| `outlook` | Experimental monthly outlook based on a birth chart |
| `timezone` | Suggested or overridden time zone and the UTC instant for a local date and time |
| `profile` | Save or read CLI preferences and named places in a local JSON file |

The CLI infers the time zone from the coordinates. Use `--time-zone Asia/Kolkata` or `--time-zone +05:30` to override it. Successful commands write one JSON result to stdout. Use `--compact` for one-line JSON. Errors go to stderr with a nonzero exit status. [CLI options and output fields](docs/development.md#cli-options-and-output)

Pass `--profile FILE` on a calculation to reuse a default place, language, and ayanamsa. Add `--saved-place NAME` to select another place from that file. [Set up a CLI profile](docs/development.md#local-cli-profiles)

## Checks

- `npm test` runs the test suite.
- `npm run build` checks TypeScript and builds the production app.
- `npm run eval:calculations` compares results with checked-in reference fixtures. [Calculation conventions, reference data, and tolerances](docs/calculation-validation.md)

## More documentation

- [Using the app and setting up offline access](docs/user-guide.md)
- [Development and deployment](docs/development.md)
- [Monthly outlook rules](docs/outlook.md)

## License

Kundali Kit uses the MIT license. Bundled third-party assets retain their own license terms. [License](LICENSE)
