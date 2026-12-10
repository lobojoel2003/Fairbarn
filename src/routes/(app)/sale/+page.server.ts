import { fail } from '@sveltejs/kit';
import { and, asc, eq, sql } from 'drizzle-orm';
import { parseDollars } from '#lib/domain/money.ts';
import { requireUser } from '#lib/server/auth.ts';
import { loadLedger } from '#lib/server/books.ts';
import { db } from '#lib/server/db/index.ts';
import { buyers, saleState } from '#lib/server/db/schema.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, ints, isUniqueViolation, optText, text } from '#lib/server/forms.ts';
import {
	markNoSale,
	recordSale,
	reopenLot,
	SaleError,
	setBoardLot,
	setBoardMessage
} from '#lib/server/sale.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'sale');
	const fair = await requireFair();
	const [ledger, buyerRows, [state], [next]] = await Promise.all([
		loadLedger(fair.id),
		db
			.select({
				id: buyers.id,
				bidderNumber: buyers.bidderNumber,
				name: buyers.name,
				company: buyers.company
			})
			.from(buyers)
			.where(eq(buyers.fairId, fair.id))
			.orderBy(asc(buyers.bidderNumber), asc(buyers.name)),
		db.select().from(saleState).where(eq(saleState.fairId, fair.id)),
		db
			.select({ n: sql<number>`coalesce(max(${buyers.bidderNumber}), 0) + 1` })
			.from(buyers)
			.where(eq(buyers.fairId, fair.id))
	]);
	return {
		lots: ledger.lots.map((l) => ({
			id: l.id,
			lotNumber: l.lotNumber,
			status: l.status,
			exhibitor: `${l.exhibitor.firstName} ${l.exhibitor.lastName}`,
			club: l.exhibitor.club,
			species: l.species,
			className: l.className,
			placing: l.animal.placing,
			champion: l.animal.champion,
			weight: l.saleWeight ?? l.animal.weight,
			earTag: l.animal.earTag,
			priceBasis: l.priceBasis,
			bidCents: l.bidCents,
			grossCents: l.grossCents,
			buyerIds: l.buyers.map((b) => b.buyer.id),
			addonCents: l.addons.reduce((a, x) => a + x.amountCents, 0)
		})),
		buyers: buyerRows,
		board: {
			lotId: state?.currentLotId ?? null,
			bidCents: state?.currentBidCents ?? null,
			message: state?.message ?? ''
		},
		nextBidder: Number(next?.n ?? 1)
	};
};

export const actions: Actions = {
	bring: async (event) => {
		requireUser(event, 'sale');
		const fair = await requireFair();
		const lotId = int(await event.request.formData(), 'lotId');
		await setBoardLot(fair.id, lotId);
		return {};
	},

	sell: async (event) => {
		const user = requireUser(event, 'sale');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const lotId = int(fd, 'lotId');
		const bidCents = parseDollars(text(fd, 'bid'));
		const buyerIds = ints(fd, 'buyerId');
		const priceBasis = text(fd, 'priceBasis') === 'per_head' ? 'per_head' : 'per_lb';
		if (!lotId) return fail(400, { error: 'Choose a lot.' });
		if (bidCents === null || bidCents <= 0) return fail(400, { error: 'Enter the winning bid.' });
		if (buyerIds.length === 0) return fail(400, { error: 'Add the buyer’s bidder number.' });
		try {
			const res = await recordSale({
				fairId: fair.id,
				lotId,
				priceBasis,
				bidCents,
				buyerIds,
				userId: user.id
			});
			return { sold: { lotId, grossCents: res.grossCents } };
		} catch (err) {
			if (err instanceof SaleError) return fail(400, { error: err.message });
			throw err;
		}
	},

	nosale: async (event) => {
		const user = requireUser(event, 'sale');
		const fair = await requireFair();
		const lotId = int(await event.request.formData(), 'lotId');
		if (!lotId) return fail(400, { error: 'Choose a lot.' });
		await markNoSale(fair.id, lotId, user.id);
		return {};
	},

	reopen: async (event) => {
		const user = requireUser(event, 'sale');
		const fair = await requireFair();
		const lotId = int(await event.request.formData(), 'lotId');
		if (!lotId) return fail(400, { error: 'Choose a lot.' });
		await reopenLot(fair.id, lotId, user.id);
		return {};
	},

	message: async (event) => {
		requireUser(event, 'sale');
		const fair = await requireFair();
		await setBoardMessage(fair.id, optText(await event.request.formData(), 'message', 160));
		return {};
	},

	addBuyer: async (event) => {
		requireUser(event, 'sale');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const name = text(fd, 'name');
		const bidderNumber = int(fd, 'bidderNumber');
		if (!name) return fail(400, { error: 'Buyer name is required.' });
		if (!bidderNumber || bidderNumber < 1)
			return fail(400, { error: 'Give the buyer a bidder number.' });
		try {
			const [row] = await db
				.insert(buyers)
				.values({
					fairId: fair.id,
					name,
					bidderNumber,
					company: optText(fd, 'company'),
					phone: optText(fd, 'phone'),
					email: optText(fd, 'email')
				})
				.returning({ id: buyers.id });
			return { newBuyerId: row.id };
		} catch (err) {
			if (isUniqueViolation(err)) {
				const [existing] = await db
					.select()
					.from(buyers)
					.where(and(eq(buyers.fairId, fair.id), eq(buyers.bidderNumber, bidderNumber)));
				return fail(400, {
					error: `Bidder #${bidderNumber} is already ${existing?.company ?? existing?.name}.`
				});
			}
			throw err;
		}
	}
};
