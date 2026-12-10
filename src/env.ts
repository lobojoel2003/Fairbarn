import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) =>
	value && value.trim() !== '' ? value.trim() : undefined;

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Postgres connection string, e.g. postgres://user:pass@localhost:5432/fairbarn',
		// Required to run, but not to build: the server refuses to start without it (see #lib/server/db).
		schema: (value) => value ?? ''
	},
	STRIPE_SECRET_KEY: {
		description: 'Optional. Stripe secret key; when set, online add-ons can be paid by card.',
		schema: optional
	},
	STRIPE_WEBHOOK_SECRET: {
		description: 'Optional. Signing secret for the Stripe webhook at /api/stripe/webhook.',
		schema: optional
	},
	MIGRATE_ON_START: {
		description: 'Run database migrations when the server starts (default "true").',
		schema: (value) => (value ?? 'true').toLowerCase() !== 'false'
	}
});
