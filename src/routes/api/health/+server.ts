import { json } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	let database = 'ok';
	try {
		await db.execute(sql`select 1`);
	} catch {
		database = 'unreachable';
	}
	return json(
		{
			status: database === 'ok' ? 'ok' : 'degraded',
			version: __APP_VERSION__,
			build: __BUILD_NUMBER__,
			commit: __GIT_SHA__,
			builtAt: __BUILD_DATE__,
			database
		},
		{ status: database === 'ok' ? 200 : 503, headers: { 'cache-control': 'no-store' } }
	);
};
