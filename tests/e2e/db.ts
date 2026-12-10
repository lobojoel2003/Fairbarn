import postgres from 'postgres';
import { runMigrations } from '../../src/lib/server/db/client';

export const E2E_DATABASE_URL =
	process.env.E2E_DATABASE_URL ?? 'postgres://fairbarn:fairbarn@localhost:5432/fairbarn_test';

/** Empty every table (the schema stays) so the first-run setup flow can be tested. */
export async function resetDatabase() {
	await runMigrations(E2E_DATABASE_URL);
	const sql = postgres(E2E_DATABASE_URL, { max: 1, onnotice: () => {} });
	try {
		await sql.unsafe(
			'TRUNCATE audit_log, sync_ops, sale_state, payments, addons, lot_buyers, lots, buyers, weigh_ins, animals, exhibitors, classes, species, fairs, sessions, users RESTART IDENTITY CASCADE'
		);
	} finally {
		await sql.end();
	}
}
