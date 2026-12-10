import { eq } from 'drizzle-orm';
import { confirmAddon } from '#lib/server/addons.ts';
import { db } from '#lib/server/db/index.ts';
import { addons } from '#lib/server/db/schema.ts';
import { stripe, stripeEnabled } from '#lib/server/stripe.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const sessionId = url.searchParams.get('session_id');
	if (sessionId && stripeEnabled()) {
		try {
			const session = await stripe().checkout.sessions.retrieve(sessionId);
			const [addon] = await db.select().from(addons).where(eq(addons.stripeSessionId, session.id));
			if (addon && session.payment_status === 'paid') {
				// The webhook normally gets here first; confirming twice is harmless.
				await confirmAddon(addon.id, {
					userId: null,
					stripeSessionId: session.id,
					paymentRef:
						typeof session.payment_intent === 'string' ? session.payment_intent : session.id
				});
				return {
					kind: 'paid' as const,
					amountCents: addon.amountCents,
					lot: session.metadata?.lot_number ?? null
				};
			}
			return {
				kind: 'processing' as const,
				amountCents: addon?.amountCents ?? null,
				lot: session.metadata?.lot_number ?? null
			};
		} catch {
			return { kind: 'processing' as const, amountCents: null, lot: null };
		}
	}
	const amount = Number(url.searchParams.get('amount'));
	return {
		kind: 'pledge' as const,
		amountCents: Number.isFinite(amount) && amount > 0 ? amount : null,
		lot: url.searchParams.get('lot')
	};
};
