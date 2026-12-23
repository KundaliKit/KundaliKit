---
name: kundali-cli
description: Use Kundali Kit's local CLI to generate horoscope and Panchanga reports, run astronomical calculations, or reuse saved places and preferences in an agent workflow.
---

# Kundali Kit CLI

Run from the repository root with Node.js 22.12 or newer. Run `npm ci` if dependencies are missing. Use `npm.cmd` on Windows PowerShell if script execution is disabled.

```sh
npm run --silent cli -- commands
npm run --silent cli -- horoscope --help
npm run --silent cli -- horoscope --date 2000-01-01 --time 13:30 --lat 12.97 --lon 77.59
```

Use `commands` as the JSON catalog of current flags and invocation forms. Add `--help` after any command for human-readable usage. A successful calculation writes one JSON value to stdout. Use `--compact` for one line and check exit status and stderr for errors.

## Choose a command

| Command | Use and key options |
| --- | --- |
| `horoscope` | Birth report with charts, Ashtakavarga, Vimshottari, and conditional Ashtottari. Antardashas are in `subperiods`. `--pratyantars` adds a third level to Vimshottari. |
| `panchanga` | Panchanga at a specific local date and time. |
| `daily-panchanga` | Day timeline and muhurtas. Use `--date`, optionally add `--time`, or use `--now`. |
| `calendar` | Monthly tithi intervals, Moon phases, and rise/set times. Use `--month YYYY-MM`. |
| `eclipses` | Use `--year YYYY` and optionally `--visible-only` for local visibility. Includes per-contact Ghati readings and umbral lunar eclipse details. |
| `vedic-clock` | Horas, muhurtas, and Ghati readings. Use `--date` with optional `--time`, or `--now`. |
| `ghati` | Convert `--date` and `--time` or `--now` to Ghati, Vighati, and Vipala. To reverse, use the returned `sunriseDate` with `--date`, plus `--ghati` and optional `--vighati` and `--vipala`. |
| `sky` | Choose `--view sky`, `zodiac`, or `system`. Use `--orbits` with `--view system`. |
| `outlook` | Pass birth `--date` and `--time`, then `--from YYYY-MM`. Use `--months`, `--layers`, and `--drivers` for the span and score details. |
| `timezone` | Get the suggested time zone. Add `--date` and `--time` for the UTC instant and offset. |
| `profile` | Read or save a local profile for repeated calculations. |

Use signed decimal `--lat` and `--lon`, or pass `--profile FILE` to use its default place. Select another saved place with `--saved-place NAME`. The CLI infers the time zone when needed. Override it with `--time-zone` and an IANA zone or fixed UTC offset. For a repeated local time, pass `--disambiguation earlier` or `later` if the occurrence is known.

Where supported, use `--ayanamsa lahiri`, `true-lahiri`, or `raman` and an optional signed `--correction-arcseconds`. Use `--lang en`, `kn`, or `hi` for help and input messages. [CLI reference and output fields](../../../docs/development.md#cli-options-and-output)

## Reuse preferences

Pass `--profile FILE` to opt in for each invocation. Read a profile with `profile --profile FILE`. Save a complete UTF-8 JSON document with `profile --profile FILE --write SOURCE` or use `--write -` for stdin. Explicit calculation flags override saved defaults. Keep birth details in the report invocation. [Profile format and examples](../../../docs/development.md#local-cli-profiles)
