# Kundali Kit

React, TypeScript, and Vite app for Vedic horoscopes and Panchanga. The browser and Node.js CLI use the same local calculations.

## Project map

- `src/astro/`: calculations, time zones, and ephemeris.
- `src/cli.ts`: JSON commands for horoscope, Panchanga, calendar, and sky data.
- `src/App.tsx` and `src/calculator/`: calculator and input controls.
- `src/settings/`, `src/report/`, `src/sky/`: preferences, reports, and Sky Explorer.
- `src/shared/` and `src/sky/skyLanguage.ts`: shared utilities and translated copy.
- `src/styles/` and `src/sky/sky.css`: screen, theme, PDF/print, and explorer styles.
- `test/` and `test/fixtures/`: calculation and regression tests.

## Conventions

- Follow existing TypeScript and React patterns; keep calculations separate from presentation.
- Put calculation changes in `src/astro/` so both interfaces use them. Preserve existing CLI JSON fields and keep calculation results on stdout and errors on stderr.
- Expose new or changed report data through the corresponding CLI command and update its output documentation and regression coverage in the same change.
- Update all three languages for user-visible text. Preserve Unicode, accessibility, and responsive layouts.
- Preserve saved browser preferences and places when changing storage formats.
- Keep time-zone conversion date-aware and preserve explicit overrides and ambiguous-time handling.
- Check both South and North Indian chart styles and print output when changing reports.
- Do not commit secrets or local `.env` files.
- Do not add `Co-Authored-By:` trailers to commit messages.
- Write validation, comparison, and one-off analysis scripts in TypeScript, JavaScript, or `.mjs` (run with `node --experimental-strip-types`, as the npm scripts do) rather than Python, so they reuse the project's own modules and need no extra runtime. Keep throwaway scripts outside the repository, and commit only the ones that become part of the test suite or evaluation.
- Follow the concise dropdown guidance in `.agents/skills/ux/SKILL.md` for relevant UI changes.
- Use the [Kundali CLI skill](.agents/skills/kundali-cli/SKILL.md) when running calculations or generating reports from the command line.
- For reviews of astronomical or Jyotisha calculations and their inputs or outputs, use `.agents/skills/kundali-calculation-review/SKILL.md`.

## Checks

- `npm test` runs the test suite; `npm run build` runs TypeScript checks and builds the app.
- Run `npm run --silent cli -- --help` for CLI usage and see the [CLI examples](README.md#command-line).
- For calculation changes, also consider `npm run eval:calculations` and the reference fixtures.
- On Windows PowerShell, use `npm.cmd` if script execution prevents `npm` from running.
