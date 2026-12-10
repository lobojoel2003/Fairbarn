import { building } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import { createDb } from './client';

if (!DATABASE_URL && !building) {
	throw new Error(
		'DATABASE_URL is not set. Point it at your Postgres database (see .env.example).'
	);
}

// postgres.js connects lazily, so creating the pool during `vite build` opens no connection.
const { db, client } = createDb(DATABASE_URL || 'postgres://localhost/fairbarn');

export { db, client };
export * as t from './schema';
