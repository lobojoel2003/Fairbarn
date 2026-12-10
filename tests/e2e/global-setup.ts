import postgres from 'postgres';
import { runMigrations } from '../../src/lib/server/db/client';

/** Start every run from an empty, migrated database so the first-run setup flow is tested. */
export default async function globalSetup() {
	const url =
		process.env.E2E_DATABASE_URL ?? 'postgres://fairbarn:fairbarn@localhost:5432/fairbarn_test';
	await runMigrations(url);
	const sql = postgres(url, { max: 1, onnotice: () => {} });
	await sql.unsafe(
		'TRUNCATE audit_log, sync_ops, sale_state, payments, addons, lot_buyers, lots, buyers, weigh_ins, animals, exhibitors, classes, species, fairs, sessions, users RESTART IDENTITY CASCADE'
	);
	await sql.end();
}
