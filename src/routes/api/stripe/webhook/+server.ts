import { error, json } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import { confirmAddon } from '#lib/server/addons.ts';
import { db } from '#lib/server/db/index.ts';
import { addons } from '#lib/server/db/schema.ts';
import { stripe, stripeEnabled, webhookSecret } from '#lib/server/stripe.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const secret = webhookSecret();
	if (!stripeEnabled() || !secret) error(404, 'Stripe is not configured.');
	const signature = request.headers.get('stripe-signature');
	if (!signature) error(400, 'Missing signature.');

	let event: Stripe.Event;
	try {
		event = stripe().webhooks.constructEvent(await request.text(), signature, secret);
	} catch {
		error(400, 'Invalid signature.');
	}

	if (
		event.type === 'checkout.session.completed' ||
		event.type === 'checkout.session.async_payment_succeeded'
	) {
		const session = event.data.object;
		if (session.payment_status === 'paid') {
			const [addon] = await db.select().from(addons).where(eq(addons.stripeSessionId, session.id));
			if (addon) {
				await confirmAddon(addon.id, {
					userId: null,
					stripeSessionId: session.id,
					paymentRef:
						typeof session.payment_intent === 'string' ? session.payment_intent : session.id
				});
			}
		}
	} else if (
		event.type === 'checkout.session.expired' ||
		event.type === 'checkout.session.async_payment_failed'
	) {
		await db
			.update(addons)
			.set({ status: 'void' })
			.where(and(eq(addons.stripeSessionId, event.data.object.id), eq(addons.status, 'pending')));
	}
	return json({ received: true });
};
