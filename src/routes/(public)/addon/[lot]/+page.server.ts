import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { parseDollars } from '#lib/domain/money.ts';
import { findOrCreateContributor } from '#lib/server/addons.ts';
import { publicCatalog } from '#lib/server/catalog.ts';
import { db } from '#lib/server/db/index.ts';
import { addons, lots } from '#lib/server/db/schema.ts';
import { requireFair } from '#lib/server/fair.ts';
import { emailPattern, optText, text } from '#lib/server/forms.ts';
import { stripe, stripeEnabled } from '#lib/server/stripe.ts';
import type { Actions, PageServerLoad } from './$types';

const MIN = 500; // $5
const MAX = 1_000_000; // $10,000

const recent = new Map<string, number[]>();
function tooMany(ip: string) {
	const now = Date.now();
	const hits = (recent.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
	hits.push(now);
	recent.set(ip, hits);
	if (recent.size > 5000) recent.delete(recent.keys().next().value!);
	return hits.length > 12;
}

async function findLot(fairId: number, lotNumber: number) {
	const catalog = await publicCatalog(fairId);
	const lot = catalog.find((l) => l.lotNumber === lotNumber);
	if (!lot || lot.status === 'no_sale') error(404, 'That lot is not in the sale.');
	return lot;
}

export const load: PageServerLoad = async ({ params, url }) => {
	const fair = await requireFair();
	const lot = await findLot(fair.id, Number(params.lot));
	return {
		lot,
		card: stripeEnabled(),
		paymentInstructions: fair.paymentInstructions,
		canceled: url.searchParams.has('canceled')
	};
};

export const actions: Actions = {
	default: async ({ request, params, url, getClientAddress }) => {
		const fair = await requireFair();
		const lot = await findLot(fair.id, Number(params.lot));
		const fd = await request.formData();
		const values = {
			name: text(fd, 'name').slice(0, 120),
			email: text(fd, 'email').toLowerCase().slice(0, 200),
			phone: optText(fd, 'phone', 40),
			address: optText(fd, 'address', 200),
			city: optText(fd, 'city', 80),
			state: optText(fd, 'state', 40),
			zip: optText(fd, 'zip', 20),
			message: optText(fd, 'message', 300),
			amount: text(fd, 'amount'),
			method: text(fd, 'method') === 'card' && stripeEnabled() ? 'card' : 'pledge'
		};
		if (!fair.addonsOpen) return fail(400, { ...values, error: 'Online add-ons are closed.' });
		if (text(fd, 'website')) redirect(303, '/addon/thanks'); // honeypot: quietly drop bots
		if (tooMany(getClientAddress()))
			return fail(429, {
				...values,
				error: 'Too many add-ons from this connection. Please call the fair office.'
			});

		const amountCents = parseDollars(values.amount);
		if (amountCents === null || amountCents < MIN)
			return fail(400, { ...values, error: 'The smallest online add-on is $5.' });
		if (amountCents > MAX)
			return fail(400, {
				...values,
				error: 'For gifts over $10,000 please contact the fair office.'
			});
		if (!values.name)
			return fail(400, { ...values, error: 'Tell us your name so the exhibitor can thank you.' });
		if (!emailPattern.test(values.email))
			return fail(400, { ...values, error: 'Enter an email address for your receipt.' });

		const contributor = await findOrCreateContributor(fair.id, {
			name: values.name,
			email: values.email,
			phone: values.phone,
			address: values.address,
			city: values.city,
			state: values.state,
			zip: values.zip
		});
		const [lotRow] = await db
			.select({ id: lots.id })
			.from(lots)
			.where(and(eq(lots.id, lot.lotId), eq(lots.fairId, fair.id)));
		if (!lotRow) error(404, 'That lot is not in the sale.');
		const [addon] = await db
			.insert(addons)
			.values({
				fairId: fair.id,
				lotId: lot.lotId,
				buyerId: contributor.id,
				amountCents,
				status: 'pending',
				source: 'online',
				message: values.message
			})
			.returning();

		if (values.method === 'card') {
			const session = await stripe().checkout.sessions.create({
				mode: 'payment',
				customer_email: values.email,
				line_items: [
					{
						quantity: 1,
						price_data: {
							currency: 'usd',
							unit_amount: amountCents,
							product_data: {
								name: `Add-on for Lot ${lot.lotNumber}: ${lot.exhibitorName}`,
								description: `${fair.year} ${fair.name} Junior Livestock Sale · ${lot.species}`
							}
						}
					}
				],
				metadata: {
					addon_id: String(addon.id),
					fair_id: String(fair.id),
					lot_number: String(lot.lotNumber)
				},
				success_url: `${url.origin}/addon/thanks?session_id={CHECKOUT_SESSION_ID}`,
				cancel_url: `${url.origin}/addon/${lot.lotNumber}?canceled=1`
			});
			await db.update(addons).set({ stripeSessionId: session.id }).where(eq(addons.id, addon.id));
			if (!session.url) error(502, 'Could not start the card payment.');
			redirect(303, session.url);
		}

		redirect(303, `/addon/thanks?lot=${lot.lotNumber}&amount=${amountCents}`);
	}
};
