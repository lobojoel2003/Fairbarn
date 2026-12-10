# Security policy

Fairbarn stores information about young exhibitors (names, ages, contact details) and money owed to them. Please treat security problems seriously and report them privately.

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.x     | yes       |

## Reporting a vulnerability

Use GitHub's private vulnerability reporting: open the [Security tab](https://github.com/lobojoel2003/Fairbarn/security/advisories/new) of this repository and choose **Report a vulnerability**. Please include the version and build (from `/api/health`), what an attacker could do, and steps to reproduce. Do not include real exhibitor or buyer data.

You can expect an acknowledgement within a week. Fixes are released as patch versions and noted in the changelog.

## Running Fairbarn safely

- Serve it over HTTPS and set `ORIGIN` to the public URL.
- Give every volunteer their own account with the narrowest role that fits (scale, ring or sale clerk), and disable accounts after fair week.
- Use a strong, unique Postgres password and keep the database off the public internet.
- Keep `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` out of version control.
- Back up the database, and restrict who can download statements and exports: they contain minors' personal information.

## What Fairbarn does for you

- Passwords are hashed with scrypt; session tokens are random, stored only as SHA-256 hashes, and sent in `HttpOnly`, `SameSite=Lax` cookies.
- Sign-in attempts are rate limited, and form posts are checked against the site origin.
- Staff pages, documents and APIs check the user's role on the server.
- Public pages show exhibitor names, clubs and sale results only, never addresses, phone numbers or email.
- Stripe webhooks are verified with the signing secret; CSV exports neutralize spreadsheet formulas.
