import { fail, redirect } from '@sveltejs/kit';
import { asc, eq, sql } from 'drizzle-orm';
import { requireUser } from '#lib/server/auth.ts';
import { invoicesFrom, loadLedger } from '#lib/server/books.ts';
import { db } from '#lib/server/db/index.ts';
import { buyers } from '#lib/server/db/schema.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, isUniqueViolation, optText, text } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const ledger = await loadLedger(fair.id);
	const invoices = new Map(invoicesFrom(ledger).map((i) => [i.buyer.id, i]));
	const all = await db
		.select()
		.from(buyers)
		.where(eq(buyers.fairId, fair.id))
		.orderBy(asc(buyers.bidderNumber), asc(buyers.name));
	const [next] = await db
		.select({ n: sql<number>`coalesce(max(${buyers.bidderNumber}), 0) + 1` })
		.from(buyers)
		.where(eq(buyers.fairId, fair.id));
	return {
		nextBidder: Number(next?.n ?? 1),
		buyers: all.map((b) => {
			const inv = invoices.get(b.id);
			return {
				id: b.id,
				bidderNumber: b.bidderNumber,
				name: b.name,
				company: b.company,
				email: b.email,
				lots: inv?.purchases.length ?? 0,
				addons: inv?.addons.length ?? 0,
				totals: inv?.totals ?? null
			};
		})
	};
};

export const actions: Actions = {
	create: async (event) => {
		requireUser(event, 'money');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const name = text(fd, 'name');
		if (!name) return fail(400, { error: 'Buyer name is required.' });
		try {
			const [row] = await db
				.insert(buyers)
				.values({
					fairId: fair.id,
					name,
					bidderNumber: int(fd, 'bidderNumber'),
					company: optText(fd, 'company'),
					email: optText(fd, 'email'),
					phone: optText(fd, 'phone')
				})
				.returning({ id: buyers.id });
			redirect(303, `/buyers/${row.id}`);
		} catch (err) {
			if (isUniqueViolation(err))
				return fail(400, { error: 'That bidder number is already assigned.' });
			throw err;
		}
	}
};
