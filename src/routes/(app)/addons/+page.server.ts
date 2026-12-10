import { fail } from '@sveltejs/kit';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { parseDollars } from '#lib/domain/money.ts';
import { confirmAddon, findOrCreateContributor, voidAddon } from '#lib/server/addons.ts';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { addons, animals, buyers, exhibitors, lots } from '#lib/server/db/schema.ts';
import { publishBoard } from '#lib/server/events.ts';
import { audit, requireFair } from '#lib/server/fair.ts';
import { int, optText, text } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const rows = await db
		.select({
			id: addons.id,
			amountCents: addons.amountCents,
			status: addons.status,
			source: addons.source,
			message: addons.message,
			createdAt: addons.createdAt,
			stripe: sql<boolean>`${addons.stripeSessionId} is not null`,
			lotNumber: lots.lotNumber,
			exhibitor: sql<string>`${exhibitors.firstName} || ' ' || ${exhibitors.lastName}`,
			buyerId: buyers.id,
			contributor: sql<string>`coalesce(${buyers.company}, ${buyers.name})`,
			email: buyers.email
		})
		.from(addons)
		.innerJoin(lots, eq(lots.id, addons.lotId))
		.innerJoin(animals, eq(animals.id, lots.animalId))
		.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
		.innerJoin(buyers, eq(buyers.id, addons.buyerId))
		.where(eq(addons.fairId, fair.id))
		.orderBy(desc(addons.createdAt));
	const lotOptions = await db
		.select({
			id: lots.id,
			lotNumber: lots.lotNumber,
			exhibitor: sql<string>`${exhibitors.firstName} || ' ' || ${exhibitors.lastName}`
		})
		.from(lots)
		.innerJoin(animals, eq(animals.id, lots.animalId))
		.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
		.where(eq(lots.fairId, fair.id))
		.orderBy(asc(lots.lotNumber));
	const buyerOptions = await db
		.select({
			id: buyers.id,
			bidderNumber: buyers.bidderNumber,
			name: buyers.name,
			company: buyers.company
		})
		.from(buyers)
		.where(eq(buyers.fairId, fair.id))
		.orderBy(asc(buyers.name));
	return { addons: rows, lots: lotOptions, buyers: buyerOptions, open: fair.addonsOpen };
};

export const actions: Actions = {
	confirm: async (event) => {
		const user = requireUser(event, 'money');
		await requireFair();
		const id = int(await event.request.formData(), 'id');
		if (!id) return fail(400, { error: 'Bad request.' });
		await confirmAddon(id, { userId: user.id });
		return {
			message:
				'Add-on confirmed. It now appears on the contributor’s invoice and the exhibitor’s statement.'
		};
	},

	void: async (event) => {
		const user = requireUser(event, 'money');
		const fair = await requireFair();
		const id = int(await event.request.formData(), 'id');
		if (!id) return fail(400, { error: 'Bad request.' });
		await voidAddon(fair.id, id, user.id);
		return { message: 'Add-on voided.' };
	},

	record: async (event) => {
		const user = requireUser(event, 'money');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const lotId = int(fd, 'lotId');
		const amountCents = parseDollars(text(fd, 'amount'));
		let buyerId = int(fd, 'buyerId');
		if (!lotId) return fail(400, { error: 'Choose the lot.' });
		if (!amountCents) return fail(400, { error: 'Enter the amount.' });
		if (!buyerId) {
			const name = text(fd, 'name');
			if (!name) return fail(400, { error: 'Choose a contributor or type a new name.' });
			buyerId = (
				await findOrCreateContributor(fair.id, {
					name,
					email: optText(fd, 'email'),
					phone: optText(fd, 'phone')
				})
			).id;
		}
		const [lot] = await db
			.select()
			.from(lots)
			.where(and(eq(lots.id, lotId), eq(lots.fairId, fair.id)));
		if (!lot) return fail(404, { error: 'Lot not found.' });
		const [row] = await db
			.insert(addons)
			.values({
				fairId: fair.id,
				lotId,
				buyerId,
				amountCents,
				status: 'confirmed',
				source: 'office',
				confirmedAt: new Date()
			})
			.returning();
		await audit({
			fairId: fair.id,
			userId: user.id,
			action: 'addon.confirmed',
			entity: 'addon',
			entityId: row.id,
			detail: { amountCents }
		});
		await publishBoard(fair.id);
		return { message: `Add-on recorded for lot ${lot.lotNumber}.` };
	}
};
