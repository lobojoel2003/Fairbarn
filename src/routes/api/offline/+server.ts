import { error, json } from '@sveltejs/kit';
import { can } from '#lib/domain/permissions.ts';
import { requireApiUser } from '#lib/server/auth.ts';
import { requireFair } from '#lib/server/fair.ts';
import { showSnapshot } from '#lib/server/snapshot.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const user = requireApiUser(event);
	if (!can(user.role, 'scale') && !can(user.role, 'ring')) error(403, 'Not allowed.');
	const fair = await requireFair();
	return json(await showSnapshot(fair.id), { headers: { 'cache-control': 'private, no-store' } });
};
