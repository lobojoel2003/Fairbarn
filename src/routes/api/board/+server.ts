import { error, json } from '@sveltejs/kit';
import { loadBoardSnapshot } from '#lib/server/board.ts';
import { getActiveFair } from '#lib/server/fair.ts';
import type { RequestHandler } from './$types';

/** Current board state as JSON (polling fallback and embeds). */
export const GET: RequestHandler = async () => {
	const fair = await getActiveFair();
	if (!fair) error(404, 'No fair.');
	return json(await loadBoardSnapshot(fair.id), { headers: { 'cache-control': 'no-store' } });
};
