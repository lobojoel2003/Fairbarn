<p align="center">
  <img src="static/favicon.svg" alt="" width="88" height="88" />
</p>

<h1 align="center">Fairbarn</h1>

<p align="center">
  <strong>Livestock show and youth auction manager for county fairs.</strong><br />
  Entries, weigh-ins, ear tags, placings, the sale order, bids, buyer add-ons, invoices and every exhibitor's check, in one open-source app that keeps working when the barn has no signal.
</p>

<p align="center">
  <a href="https://github.com/lobojoel2003/Fairbarn/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/lobojoel2003/Fairbarn/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://github.com/lobojoel2003/Fairbarn/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/lobojoel2003/Fairbarn?sort=semver" /></a>
  <a href="https://github.com/lobojoel2003/Fairbarn/pkgs/container/fairbarn"><img alt="Docker image" src="https://img.shields.io/badge/docker-ghcr.io%2Flobojoel2003%2Ffairbarn-2496ED?logo=docker&logoColor=white" /></a>
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue" /></a>
</p>

<p align="center">
  <img src="docs/screenshots/sale-board.png" alt="The live sale board on the projector: lot 35, the exhibitor's name, current bid, up next, recently sold, and a QR code for add-ons" width="900" />
</p>

---

## Why Fairbarn

County and state fairs run junior livestock shows where 4-H and FFA members exhibit animals they raised, then sell them at a youth auction. The fair office handles entries, weigh-ins, ear tags, class placements, the sale order, bids, buyer add-ons, invoices and the check each young exhibitor gets. Most of this still runs in an aging desktop database or on paper, with volunteers re-keying data late at night during fair week.

The stakes are real. One Texas youth fair invoiced **$801,542 across 217 lots** at its 2024 sale ([Bell County 2024 buy totals](https://agrilife.org/bellctyyouthfair/files/2024/03/2024-Main-Buy-totals.pdf)). A [Journal of Extension report](https://archives.joe.org/joe/2009october/tt5.php) from Union County, Oregon found that computerizing a show of about 680 exhibitors **cut staff labor by over 60%** and had the sale list ready a full day before the auction. Fairs now take buyer add-ons online, as [Allen County, Ohio](https://allen.osu.edu/news/accepting-add-ons-online) does.

The dominant tool, ShoWorks, dates from 1994 and is built on Microsoft Access; neither it nor its add-ons publish prices. On GitHub there was one 2-star [Livestock-Auction](https://github.com/The-Missing-Semicolon/Livestock-Auction) repository from 2023 and a few one-offs. Fairbarn is a maintained, open-source alternative a fair can run on a $5 server or a laptop in the fair office.

## What it does

### Weigh-in on a phone, flagged on the spot

A volunteer at the scale scans the ear tag with the phone camera (or a Bluetooth scanner, or types it), enters the weight, and Fairbarn immediately places the animal in its weight class or flags it **out of limits** with how far under or over it is. Animals that weigh into a different class are moved automatically.

The station works with no signal: the animal list is kept on the device and weights are queued, then uploaded in order when the connection comes back. Every queued record carries an ID, so a retry never double-counts.

<p align="center">
  <img src="docs/screenshots/scale-out-of-limits.png" alt="Weigh-in station on a phone flagging a 227 lb hog as out of limits, 3 lb under the 230 lb minimum" width="300" />
</p>

### An offline clerk screen for the ring

Ring stewards tap animals in placing order, reorder with arrows, save, and pick grand and reserve champions. Like the scale, it works without signal and syncs later. Printable ring sheets (one class per page, with blank placing boxes) are one click away for judges and backups.

<img src="docs/screenshots/ring-clerk.png" alt="Ring clerk screen with three hogs placed and three still in the ring" />

### Sale day: clerk console and a live board

Fairbarn builds the sale order (grand champions, then reserve champions, then each species by class and placing, honoring a per-exhibitor sale limit), and the sale clerk runs the auction from one screen: put a lot on the board, type the bid as the auctioneer calls it, enter bidder numbers (several for a buyer group), and hit **SOLD**.

The board on the projector and the public web page update live over Server-Sent Events backed by Postgres `LISTEN/NOTIFY`, so several app instances stay in step. The board shows the lot, the current bid and lot total, what is up next, what just sold, and a QR code that takes the crowd straight to the add-on page.

<img src="docs/screenshots/sale-clerk.png" alt="Sale clerk console with the lot list, current lot, bid entry and SOLD button" />

### Add-ons from anywhere

Grandparents can add $50 to a grandchild's lot from home. The public add-on page finds a lot by exhibitor name or number, and the contributor pays by card through Stripe Checkout (optional) or pledges and is invoiced. Card payments confirm themselves through a signed webhook; pledges wait for the office to confirm them.

<p align="center">
  <img src="docs/screenshots/addon-phone.png" alt="The add-on form on a phone, with $25, $50, $100 and $250 buttons" width="300" />
</p>

### Closing the books

When the sale ends, every exhibitor gets a statement (sale price, each add-on, commission, net check) and a thank-you letter addressed to each buyer and add-on contributor, from a template the fair edits. Every buyer gets an invoice listing their animals (with their share when a group bought together), their add-ons and payments received. The office records check numbers and payments as they come in.

<p>
  <img src="docs/screenshots/statement-pdf.png" alt="Exhibitor statement PDF" width="49%" />
  <img src="docs/screenshots/invoice-pdf.png" alt="Buyer invoice PDF" width="49%" />
</p>

### Everything else a fair office needs

- **Entries:** exhibitors and animals by hand, or a CSV import that understands common column names and checks for duplicate ear tags before anything is saved.
- **Species and weight classes** with per-species pricing (per pound or per head) and scale resolution (1 lb for steers, 0.1 lb for rabbit pens). A first-run option loads common market classes to start from.
- **Roles:** administrator, fair office, scale volunteer, ring clerk and sale clerk. Each volunteer sees only their screens.
- **Reports:** results by species (sales, add-ons, average $/lb, high sale), top lots, top buyers, collections, and CSV exports of sales, invoices and statements.
- **Next year:** start a new fair year that copies species, classes, rates and letter template; past years stay available.
- **Audit trail** of sales, corrections, add-ons, payments and checks on the dashboard.

<img src="docs/screenshots/dashboard.png" alt="Dashboard with fair-week checklist, money summary and recent activity" />

## Quick start

### Docker Compose

```bash
curl -O https://raw.githubusercontent.com/lobojoel2003/Fairbarn/main/docker-compose.yml
```

```bash
POSTGRES_PASSWORD='choose-a-strong-one' docker compose up -d
```

Open <http://localhost:3000>. The first visit runs setup: name your fair, choose whether to start with common species and weight classes, and create the administrator account. Database migrations run automatically when the app starts.

### Try it with demo data

From a source checkout (see below), load a fictional fair on sale day, with 46 exhibitors, 44 lots (33 sold), buyers, add-ons and payments:

```bash
npm run db:seed -- --reset
```

Sign in as `admin@fairbarn.test` (or `office@`, `scale@`, `ring@`, `sale@`) with the password `fairbarn-demo`. Every person and business in the demo is made up.

## Running from source

Requirements: Node.js 22.12 or newer and PostgreSQL 14 or newer.

```bash
git clone https://github.com/lobojoel2003/Fairbarn.git
```

```bash
cd Fairbarn && npm ci && cp .env.example .env
```

Edit `DATABASE_URL` in `.env`, then:

```bash
npm run db:migrate
```

```bash
npm run dev
```

For production, build once and run the Node server:

```bash
npm run build
```

```bash
node build
```

## Configuration

| Variable                | Required | Description                                                                                                                                                                        |
| ----------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | yes      | Postgres connection string.                                                                                                                                                        |
| `ORIGIN`                | yes¹     | The public URL people use, e.g. `https://sale.yourfair.org`. Needed behind a reverse proxy so form posts pass the CSRF check and QR codes and Stripe redirects use the right host. |
| `PORT` / `HOST`         | no       | Listen port and address (default `3000` / `0.0.0.0`).                                                                                                                              |
| `MIGRATE_ON_START`      | no       | Apply database migrations at startup (default `true`). Set `false` to run `npm run db:migrate` yourself.                                                                           |
| `STRIPE_SECRET_KEY`     | no       | Turns on card payments for online add-ons.                                                                                                                                         |
| `STRIPE_WEBHOOK_SECRET` | no²      | Signing secret for the webhook endpoint below.                                                                                                                                     |

¹ When serving on anything other than `http://localhost:3000`.
² Required when `STRIPE_SECRET_KEY` is set.

Other adapter options (`PROTOCOL_HEADER`, `HOST_HEADER`, `BODY_SIZE_LIMIT`, `SHUTDOWN_TIMEOUT`) work as documented for [`@sveltejs/adapter-node`](https://svelte.dev/docs/kit/adapter-node).

### Card payments for add-ons (optional)

1. Set `STRIPE_SECRET_KEY`.
2. In the Stripe dashboard, add a webhook endpoint at `https://your-host/api/stripe/webhook` for the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`, and set its signing secret as `STRIPE_WEBHOOK_SECRET`.
3. Card add-ons are confirmed and recorded as payments automatically. Abandoned checkouts are voided when Stripe expires them.

## Running it at the fair

- **Serve over HTTPS.** Phone cameras (ear-tag scanning) and offline support only work on secure origins. Any reverse proxy with a certificate works (Caddy, nginx, Traefik, a tunnel).
- **Let the sale board stream.** If you use nginx, disable buffering for `/api/board/stream` (`proxy_buffering off;`). The board falls back to polling if a proxy buffers anyway.
- **Open the scale and ring screens once with signal.** After that they load from the device. A badge shows what is still waiting to upload; tap it to sync.
- **Back up Postgres** (`pg_dump`) before and after sale day.
- **Health check:** `GET /api/health` returns the version, build number, commit and database status.

## How the money works

All amounts are stored as whole cents. A per-pound lot's price is the bid times the sale weight, rounded to the cent; a per-head lot's price is the bid. When a group buys together, the price is split evenly and any odd cent goes to the first buyer, so shares always add back to the lot price. Commission is figured per lot, separately for the sale price and for add-ons (the rates can differ), rounding half-cents up, so each line on a statement adds up on its own. These rules live in [`src/lib/domain`](src/lib/domain) and are covered by unit tests.

## Architecture

- [SvelteKit](https://svelte.dev/docs/kit) 3 and Svelte 5, server-rendered, with a service worker for offline use (a PWA you can add to a phone's home screen).
- PostgreSQL through [Drizzle ORM](https://orm.drizzle.team) and [postgres.js](https://github.com/porsager/postgres); SQL migrations in [`drizzle/`](drizzle).
- Offline scale and ring screens keep a snapshot and an outbox in IndexedDB and replay them to `/api/sync`.
- Live board over Server-Sent Events, fanned out with Postgres `LISTEN/NOTIFY`.
- PDFs generated on the server with [PDFKit](https://pdfkit.org).
- Tailwind CSS 4 for styling.

```
src/
  lib/domain/      pure business rules: weights, sale order, settlement, CSV, letters (unit-tested)
  lib/server/      database, auth, sync, sale, books, PDFs, Stripe, live board events
  lib/client/      IndexedDB outbox and sync loop for offline screens
  routes/(app)/    staff screens: dashboard, entries, scale, ring, sale, books, settings
  routes/(public)/ landing page, sale catalog, add-on pages
  routes/(kiosk)/  the projector sale board
  service-worker/  offline caching
scripts/           migrate, demo seed, icons, README screenshots
tests/e2e/         Playwright tests of a whole fair week
```

## Development

```bash
npm run dev           # dev server with hot reload
npm run check         # svelte-check (types)
npm run lint          # Prettier and ESLint
npm run test:unit     # Vitest
npm run test:e2e      # Playwright against a built app and a test database
npm run db:generate   # create a migration after changing src/lib/server/db/schema.ts
```

The end-to-end suite walks through a whole fair week against a fresh database: first-run setup, CSV import, weigh-ins (including one recorded offline and synced later), placings and champions, the sale order, a sale with the board updating live, an online add-on pledge confirmed by the office, and the resulting statement and PDFs. See [CONTRIBUTING.md](CONTRIBUTING.md) for setting up the test database.

## Versions, builds and releases

Fairbarn follows [Semantic Versioning](https://semver.org). Every CI run stamps its run number into the build, shown in the app menu as **v1.0.0 · build 42** and returned by `/api/health` together with the commit.

- Pushing a tag `vX.Y.Z` runs the release workflow: it checks the tag matches `package.json`, runs the full test suite, publishes a multi-architecture Docker image (`X.Y.Z`, `X.Y`, `X`, `latest`) to `ghcr.io/lobojoel2003/fairbarn`, and creates the GitHub release with notes from [CHANGELOG.md](CHANGELOG.md) and a packaged build with its SHA-256 checksum.
- Every push to `main` publishes `edge`, `sha-<commit>` and `build-<n>` images.

## Roadmap

- Packer floor / resale credits and buyer premiums
- Email delivery of invoices and statements
- Online entry forms for families
- Import from ShoWorks exports

Ideas and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

Fairbarn holds information about minors. Please report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## License

[GNU Affero General Public License v3.0 or later](LICENSE). If you run a modified Fairbarn for others over a network, you must offer them its source code.
