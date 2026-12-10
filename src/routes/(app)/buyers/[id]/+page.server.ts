import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { parseDollars } from '#lib/domain/money.ts';
import { requireUser } from '#lib/server/auth.ts';
import { invoicesFrom, loadLedger } from '#lib/server/books.ts';
import { db } from '#lib/server/db/index.ts';
import { addons, buyers, lotBuyers, payments } from '#lib/server/db/schema.ts';
import { audit, requireFair } from '#lib/server/fair.ts';
import { int, isUniqueViolation, optText, text } from '#lib/server/forms.ts';
import { invoiceNumber } from '#lib/domain/settlement.ts';
import type { Actions, PageServerLoad } from './$types';

const methods = ['cash', 'check', 'card', 'stripe', 'other'] as const;

async function getBuyer(fairId: number, id: number) {
	const [b] = await db
		.select()
		.from(buyers)
		.where(and(eq(buyers.id, id), eq(buyers.fairId, fairId)));
	if (!b) error(404, 'Buyer not found.');
	return b;
}

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const buyer = await getBuyer(fair.id, Number(event.params.id));
	const invoice =
		invoicesFrom(await loadLedger(fair.id)).find((i) => i.buyer.id === buyer.id) ?? null;
	return {
		buyer,
		number: invoiceNumber(fair.year, buyer.id),
		purchases:
			invoice?.purchases.map((p) => ({
				lotNumber: p.lot.lotNumber,
				exhibitor: `${p.lot.exhibitor.firstName} ${p.lot.exhibitor.lastName}`,
				species: p.lot.species,
				priceBasis: p.lot.priceBasis,
				bidCents: p.lot.bidCents,
				weight: p.lot.saleWeight,
				grossCents: p.lot.grossCents,
				shareCents: p.shareCents,
				coBuyers: p.coBuyers
			})) ?? [],
		addons:
			invoice?.addons.map((a) => ({
				lotNumber: a.lot.lotNumber,
				exhibitor: `${a.lot.exhibitor.firstName} ${a.lot.exhibitor.lastName}`,
				species: a.lot.species,
				amountCents: a.amountCents
			})) ?? [],
		payments: invoice?.payments ?? [],
		totals: invoice?.totals ?? null
	};
};

export const actions: Actions = {
	update: async (event) => {
		requireUser(event, 'money');
		const fair = await requireFair();
		const buyer = await getBuyer(fair.id, Number(event.params.id));
		const fd = await event.request.formData();
		const name = text(fd, 'name');
		if (!name) return fail(400, { error: 'Name is required.' });
		try {
			await db
				.update(buyers)
				.set({
					name,
					bidderNumber: int(fd, 'bidderNumber'),
					company: optText(fd, 'company'),
					address: optText(fd, 'address'),
					city: optText(fd, 'city'),
					state: optText(fd, 'state'),
					zip: optText(fd, 'zip'),
					phone: optText(fd, 'phone'),
					email: optText(fd, 'email'),
					notes: optText(fd, 'notes', 2000)
				})
				.where(eq(buyers.id, buyer.id));
		} catch (err) {
			if (isUniqueViolation(err))
				return fail(400, { error: 'That bidder number is already assigned.' });
			throw err;
		}
		return { message: 'Buyer saved.' };
	},

	pay: async (event) => {
		const user = requireUser(event, 'money');
		const fair = await requireFair();
		const buyer = await getBuyer(fair.id, Number(event.params.id));
		const fd = await event.request.formData();
		const amountCents = parseDollars(text(fd, 'amount'));
		const method = methods.find((m) => m === text(fd, 'method')) ?? 'check';
		if (!amountCents) return fail(400, { error: 'Enter the payment amount.' });
		await db.insert(payments).values({
			fairId: fair.id,
			buyerId: buyer.id,
			amountCents,
			method,
			reference: optText(fd, 'reference', 100),
			createdBy: user.id
		});
		await audit({
			fairId: fair.id,
			userId: user.id,
			action: 'payment.recorded',
			entity: 'buyer',
			entityId: buyer.id,
			detail: { amountCents, method }
		});
		return { message: 'Payment recorded.' };
	},

	deletePayment: async (event) => {
		const user = requireUser(event, 'money');
		const fair = await requireFair();
		const buyer = await getBuyer(fair.id, Number(event.params.id));
		const id = int(await event.request.formData(), 'paymentId');
		if (!id) return fail(400, { error: 'Bad request.' });
		const [row] = await db
			.delete(payments)
			.where(and(eq(payments.id, id), eq(payments.buyerId, buyer.id)))
			.returning();
		if (row)
			await audit({
				fairId: fair.id,
				userId: user.id,
				action: 'payment.deleted',
				entity: 'buyer',
				entityId: buyer.id,
				detail: { amountCents: row.amountCents }
			});
		return { message: 'Payment removed.' };
	},

	delete: async (event) => {
		requireUser(event, 'money');
		const fair = await requireFair();
		const buyer = await getBuyer(fair.id, Number(event.params.id));
		const [lot] = await db.select().from(lotBuyers).where(eq(lotBuyers.buyerId, buyer.id)).limit(1);
		const [addon] = await db.select().from(addons).where(eq(addons.buyerId, buyer.id)).limit(1);
		const [payment] = await db
			.select()
			.from(payments)
			.where(eq(payments.buyerId, buyer.id))
			.limit(1);
		if (lot || addon || payment)
			return fail(400, {
				error: 'This buyer has purchases, add-ons or payments and cannot be deleted.'
			});
		await db.delete(buyers).where(eq(buyers.id, buyer.id));
		redirect(303, '/buyers');
	}
};
