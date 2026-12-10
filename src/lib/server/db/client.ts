import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = ReturnType<typeof createDb>['db'];
export type Sql = ReturnType<typeof postgres>;

/** Create a connection pool and a typed Drizzle client. Free of SvelteKit imports so scripts can use it. */
export function createDb(url: string, options: { max?: number } = {}) {
	const client = postgres(url, { max: options.max ?? 10, onnotice: () => {} });
	const db = drizzle(client, { schema });
	return { db, client };
}

/** Apply pending SQL migrations from the `drizzle/` folder. */
export async function runMigrations(url: string, migrationsFolder = 'drizzle') {
	const client = postgres(url, { max: 1, onnotice: () => {} });
	try {
		await migrate(drizzle(client), { migrationsFolder });
	} finally {
		await client.end();
	}
}
