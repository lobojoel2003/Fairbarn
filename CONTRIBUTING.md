# Contributing to Fairbarn

Thank you for helping fairs spend less time re-keying data during fair week. Bug reports from fair offices and volunteers are as valuable as code.

Please be kind and patient in issues and reviews. Many people here volunteer for their county fair and are not software developers.

## Setting up

You need Node.js 22.12 or newer and PostgreSQL 14 or newer.

```bash
npm ci
cp .env.example .env          # then set DATABASE_URL
npm run db:migrate
npm run db:seed -- --reset    # optional demo fair
npm run dev
```

## Tests

```bash
npm run lint        # Prettier and ESLint
npm run check       # svelte-check
npm run test:unit   # Vitest: business rules in src/lib/domain and friends
npm run test:e2e    # Playwright: a whole fair week against a built app
```

The end-to-end tests need their own database, which they wipe on every run. By default they use `postgres://fairbarn:fairbarn@localhost:5432/fairbarn_test`; set `E2E_DATABASE_URL` to use another. Build first (`npm run build`); Playwright starts the built server itself. Install the browser once with `npx playwright install chromium`, or point `PW_CHROMIUM_PATH` at an existing Chromium.

## Making changes

- Business rules (weights, sale order, money, letters, CSV) belong in `src/lib/domain` as pure functions with unit tests. Money is always integer cents.
- Changing the database: edit `src/lib/server/db/schema.ts`, run `npm run db:generate -- --name short-description`, and commit the new file in `drizzle/`. Never edit a migration that has been released.
- Screens used at the scale and in the ring must keep working offline: read from the snapshot in IndexedDB and write through the outbox (`src/lib/client/offline.svelte.ts`).
- Keep personal data out of issues, logs and fixtures. Demo data must be fictional.
- If you change what a README screenshot shows, refresh it with `npm run screenshots` (see the comment at the top of `scripts/screenshots.mjs`).

Open a pull request against `main`. CI runs lint, type-checks, unit tests, end-to-end tests and a Docker build.

## Releasing (maintainers)

Fairbarn uses [Semantic Versioning](https://semver.org). Every build carries the CI run number as its build number.

1. Move the notes under `## [Unreleased]` in `CHANGELOG.md` to a new `## [X.Y.Z] - YYYY-MM-DD` section and update the links at the bottom.
2. Bump the version and tag it:
   ```bash
   npm version X.Y.Z -m "Release v%s"
   ```
3. Push the commit and the tag:
   ```bash
   git push --follow-tags
   ```

The release workflow checks that the tag matches `package.json` and the changelog, runs every test, publishes `ghcr.io/lobojoel2003/fairbarn:X.Y.Z` (plus `X.Y`, `X` and `latest`), and creates the GitHub release with the changelog notes and a packaged build.
