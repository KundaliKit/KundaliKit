# Development and deployment

## Project structure

- `src/astro/` contains calculations and time-zone handling.
- `src/calculator/`, `src/calendar/`, `src/settings/`, `src/report/`, and `src/sky/` contain the corresponding UI features.
- `src/shared/` contains shared formatting and translations. `src/styles/` contains the main, theme, and print styles.
- `test/` contains automated tests and reference fixtures.

## Development checks

Run `npm run typecheck` to check TypeScript without building. `npm run build` checks TypeScript and writes the production site to `dist/`. Use `npm run preview` to serve that build locally.

`npm test` runs regression tests, reference checks, and classical worked examples. Use `npm run eval:calculations -- --json` to see each expected and actual reference value. [Calculation validation](calculation-validation.md)

## Website deployment

The **Publish website** GitHub Actions workflow tests and builds the `main` branch, then publishes `dist/` to the `main` branch of the organization’s GitHub Pages repository. GitHub Pages serves the site at `https://<organization>.github.io/`. The workflow authenticates with the `PAGES_DEPLOY_KEY` Actions secret. Its matching public key has write access to the Pages repository.

The production build includes a web app manifest, a service worker, and an inventory of offline assets. The worker caches the app shell, lazy-loaded features, fonts, and images before the app reports that it is ready for offline use. It reuses files with matching checksums across releases. The open app checks `version.json` at most once per 24 hours and offers **Refresh** after the new release is cached. Recent hashed assets are retained on the host for 24 hours to support cached pages during deployments.
