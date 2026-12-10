import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireApiUser } from '#lib/server/auth.ts';
import { requireFair } from '#lib/server/fair.ts';
import { setBoardBid } from '#lib/server/sale.ts';
import type { RequestHandler } from './$types';

const body = z.object({ bidCents: z.number().int().min(0).max(100_000_000).nullable() });

/** Live "current bid" for the projector board while the auctioneer is calling. */
export const POST: RequestHandler = async (event) => {
	requireApiUser(event, 'sale');
	const parsed = body.safeParse(await event.request.json().catch(() => null));
	if (!parsed.success) error(400, 'Bad bid.');
	const fair = await requireFair();
	await setBoardBid(fair.id, parsed.data.bidCents);
	return json({ ok: true });
};
