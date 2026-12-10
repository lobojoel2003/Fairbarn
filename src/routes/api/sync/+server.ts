import { error, json } from '@sveltejs/kit';
import { requireApiUser } from '#lib/server/auth.ts';
import { requireFair } from '#lib/server/fair.ts';
import { applySyncOps, syncRequestSchema } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const user = requireApiUser(event);
	if (!event.request.headers.get('content-type')?.includes('application/json'))
		error(415, 'Send JSON.');
	const parsed = syncRequestSchema.safeParse(await event.request.json().catch(() => null));
	if (!parsed.success) error(400, 'Malformed sync request.');
	const fair = await requireFair();
	const results = await applySyncOps(fair.id, parsed.data.ops, user);
	return json({ results });
};
