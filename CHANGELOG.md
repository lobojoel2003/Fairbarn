# Changelog

All notable changes to Fairbarn are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The Docker image now runs every Node step on the build machine's own architecture and only copies files into the arm64 image, so multi-architecture builds no longer run under QEMU emulation (which could crash with an illegal-instruction error). A build check refuses production dependencies with native addons.
- CI builds both architectures for pull requests too, and uses `actions/checkout` v7 and `docker/metadata-action` v6.
- The release workflow retries publishing when the GitHub API has a transient error, and no longer lists the `latest` image tag twice.

## [1.0.0] - 2026-12-10

The first release: everything a fair office needs to run a junior livestock show and youth auction, from entries to the last exhibitor check.

### Added

- **First-run setup** that creates the fair and the administrator, with an option to start from common market species and weight classes.
- **Entries**: exhibitors and animals by hand, and a CSV import with a downloadable template, column-name matching, duplicate ear-tag checks and a preview before saving.
- **Species and weight classes** with per-species pricing (per pound or per head) and scale resolution.
- **Weigh-in station** for phones: ear-tag scanning with the camera (native `BarcodeDetector`, with a bundled WebAssembly decoder for iPhone) or a keyboard-wedge scanner, instant class assignment and out-of-limits flags, and offline queueing with automatic sync.
- **Ring clerk** screen that works offline: tap-to-place, reordering, champion and reserve champion selection, and printable ring sheets.
- **Sale order** generation (champions first, then species, class and placing) with a per-exhibitor sale limit and manual reordering.
- **Sale clerk console**: put lots on the board, live bid entry, bidder-number lookup, buyer groups with even splits, quick buyer registration, no-sale, corrections and reopening.
- **Live sale board** for the projector and the web, over Server-Sent Events with Postgres `LISTEN/NOTIFY` fan-out and a polling fallback, plus a QR code to the add-on page.
- **Online add-ons** with optional Stripe Checkout and a signed webhook, or pledges reviewed by the office; office-recorded add-ons.
- **Books**: buyer invoices with payments and balances, exhibitor statements (sale, add-ons, separate sale and add-on commission rates, net check), check numbers, and thank-you letters from an editable template, all as PDFs.
- **Reports** by species, top lots and buyers, collections, and CSV exports of sales, invoices and statements.
- **Roles** for administrators, fair office, scale volunteers, ring clerks and sale clerks.
- **Fair years**: start next year with this year's species, classes, rates and letter template.
- Installable **PWA** with a service worker for offline use.
- Health endpoint (`/api/health`) reporting version, build number, commit and database status.
- Docker image, Docker Compose file, and a demo data seed.
- Continuous integration (lint, type-check, unit and end-to-end tests, Docker build), CodeQL scanning, Dependabot, and a tag-driven release workflow that publishes the Docker image and GitHub release.

[Unreleased]: https://github.com/lobojoel2003/Fairbarn/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/lobojoel2003/Fairbarn/releases/tag/v1.0.0
