import { fail, redirect } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { parsePercentToBps } from '#lib/domain/money.ts';
import { unknownPlaceholders } from '#lib/domain/letters.ts';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { classes, fairs, species } from '#lib/server/db/schema.ts';
import { audit, requireFair } from '#lib/server/fair.ts';
import { bool, int, optText, text } from '#lib/server/forms.ts';
import { createFair } from '#lib/server/setup.ts';
import { stripeEnabled } from '#lib/server/stripe.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'admin');
	const fair = await requireFair();
	const all = await db
		.select({ id: fairs.id, name: fairs.name, year: fairs.year, isActive: fairs.isActive })
		.from(fairs)
		.orderBy(desc(fairs.year));
	return { settings: fair, fairs: all, stripe: stripeEnabled() };
};

export const actions: Actions = {
	save: async (event) => {
		const user = requireUser(event, 'admin');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const name = text(fd, 'name');
		const year = int(fd, 'year');
		const commissionBps = parsePercentToBps(text(fd, 'commission'));
		const addonCommissionBps = parsePercentToBps(text(fd, 'addonCommission'));
		const maxLots = int(fd, 'maxLotsPerExhibitor');
		const saleDate = optText(fd, 'saleDate');
		const template = optText(fd, 'letterTemplate', 5000);

		if (!name || !year) return fail(400, { error: 'Fair name and year are required.' });
		if (commissionBps === null || addonCommissionBps === null)
			return fail(400, { error: 'Commission must be a percentage between 0 and 100.' });
		if (maxLots === null || maxLots < 0)
			return fail(400, { error: 'Sale limit must be 0 (no limit) or more.' });
		if (saleDate && !/^\d{4}-\d{2}-\d{2}$/.test(saleDate))
			return fail(400, { error: 'Sale date is not a date.' });
		const unknown = template ? unknownPlaceholders(template) : [];
		if (unknown.length)
			return fail(400, {
				error: `Unknown letter placeholder(s): ${unknown.map((u) => `{{${u}}}`).join(', ')}`
			});

		await db
			.update(fairs)
			.set({
				name,
				year,
				location: optText(fd, 'location'),
				saleDate,
				commissionBps,
				addonCommissionBps,
				maxLotsPerExhibitor: maxLots,
				addonsOpen: bool(fd, 'addonsOpen'),
				paymentInstructions: optText(fd, 'paymentInstructions', 1000),
				statementNote: optText(fd, 'statementNote', 1000),
				letterTemplate: template
			})
			.where(eq(fairs.id, fair.id));
		await audit({
			fairId: fair.id,
			userId: user.id,
			action: 'settings.saved',
			entity: 'fair',
			entityId: fair.id
		});
		return { message: 'Settings saved.' };
	},

	newYear: async (event) => {
		const user = requireUser(event, 'admin');
		const current = await requireFair();
		const fd = await event.request.formData();
		const year = int(fd, 'year');
		if (!year || year <= current.year - 50) return fail(400, { error: 'Enter the new fair year.' });
		const fair = await db.transaction(async (tx) => {
			const created = await createFair(tx, {
				name: current.name,
				year,
				location: current.location,
				saleDate: null
			});
			await tx
				.update(fairs)
				.set({
					commissionBps: current.commissionBps,
					addonCommissionBps: current.addonCommissionBps,
					maxLotsPerExhibitor: current.maxLotsPerExhibitor,
					paymentInstructions: current.paymentInstructions,
					statementNote: current.statementNote,
					letterTemplate: current.letterTemplate
				})
				.where(eq(fairs.id, created.id));
			const oldSpecies = await tx.select().from(species).where(eq(species.fairId, current.id));
			const oldClasses = await tx.select().from(classes).where(eq(classes.fairId, current.id));
			for (const sp of oldSpecies) {
				const [row] = await tx
					.insert(species)
					.values({
						fairId: created.id,
						name: sp.name,
						sortOrder: sp.sortOrder,
						priceBasis: sp.priceBasis,
						weightStep: sp.weightStep
					})
					.returning();
				const cls = oldClasses.filter((c) => c.speciesId === sp.id);
				if (cls.length) {
					await tx.insert(classes).values(
						cls.map((c) => ({
							fairId: created.id,
							speciesId: row.id,
							name: c.name,
							minWeight: c.minWeight,
							maxWeight: c.maxWeight,
							sortOrder: c.sortOrder
						}))
					);
				}
			}
			return created;
		});
		await audit({
			fairId: fair.id,
			userId: user.id,
			action: 'fair.created',
			entity: 'fair',
			entityId: fair.id,
			detail: { from: current.year }
		});
		redirect(303, '/dashboard');
	},

	activate: async (event) => {
		requireUser(event, 'admin');
		const id = int(await event.request.formData(), 'id');
		if (!id) return fail(400, { error: 'Bad request.' });
		await db.transaction(async (tx) => {
			await tx.update(fairs).set({ isActive: false });
			await tx.update(fairs).set({ isActive: true }).where(eq(fairs.id, id));
		});
		redirect(303, '/dashboard');
	}
};
