import { fail } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { animals, classes, species } from '#lib/server/db/schema.ts';
import { speciesWithClasses } from '#lib/server/entries.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, isUniqueViolation, num, text } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'entries');
	const fair = await requireFair();
	const counts = await db
		.select({
			classId: animals.classId,
			speciesId: animals.speciesId,
			n: sql<number>`cast(count(*) as integer)`
		})
		.from(animals)
		.where(eq(animals.fairId, fair.id))
		.groupBy(animals.classId, animals.speciesId);
	return { species: await speciesWithClasses(fair.id), counts };
};

function limits(fd: FormData) {
	const minWeight = num(fd, 'minWeight');
	const maxWeight = num(fd, 'maxWeight');
	if (minWeight !== null && maxWeight !== null && minWeight > maxWeight)
		return { error: 'Minimum weight is above the maximum.' } as const;
	return { minWeight, maxWeight } as const;
}

export const actions: Actions = {
	addSpecies: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const name = text(fd, 'name');
		if (!name) return fail(400, { error: 'Name the species.' });
		const step = num(fd, 'weightStep') ?? 1;
		try {
			await db.insert(species).values({
				fairId: fair.id,
				name,
				priceBasis: text(fd, 'priceBasis') === 'per_head' ? 'per_head' : 'per_lb',
				weightStep: step > 0 ? step : 1,
				sortOrder: int(fd, 'sortOrder') ?? 99
			});
		} catch (err) {
			if (isUniqueViolation(err)) return fail(400, { error: `${name} already exists.` });
			throw err;
		}
		return { message: `${name} added.` };
	},

	updateSpecies: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const id = int(fd, 'id');
		const name = text(fd, 'name');
		if (!id || !name) return fail(400, { error: 'Name the species.' });
		const step = num(fd, 'weightStep') ?? 1;
		try {
			await db
				.update(species)
				.set({
					name,
					priceBasis: text(fd, 'priceBasis') === 'per_head' ? 'per_head' : 'per_lb',
					weightStep: step > 0 ? step : 1,
					sortOrder: int(fd, 'sortOrder') ?? 0
				})
				.where(and(eq(species.id, id), eq(species.fairId, fair.id)));
		} catch (err) {
			if (isUniqueViolation(err)) return fail(400, { error: `${name} already exists.` });
			throw err;
		}
		return { message: `${name} saved.` };
	},

	deleteSpecies: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const id = int(await event.request.formData(), 'id');
		if (!id) return fail(400, { error: 'Bad request.' });
		const [used] = await db
			.select({ id: animals.id })
			.from(animals)
			.where(eq(animals.speciesId, id))
			.limit(1);
		if (used)
			return fail(400, {
				error: 'Animals are entered in this species. Move or delete them first.'
			});
		await db.delete(species).where(and(eq(species.id, id), eq(species.fairId, fair.id)));
		return { message: 'Species deleted.' };
	},

	addClass: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const speciesId = int(fd, 'speciesId');
		const name = text(fd, 'name');
		const l = limits(fd);
		if (!speciesId || !name) return fail(400, { error: 'Name the class.' });
		if ('error' in l) return fail(400, { error: l.error });
		const [sp] = await db
			.select()
			.from(species)
			.where(and(eq(species.id, speciesId), eq(species.fairId, fair.id)));
		if (!sp) return fail(404, { error: 'Species not found.' });
		try {
			await db
				.insert(classes)
				.values({ fairId: fair.id, speciesId, name, ...l, sortOrder: int(fd, 'sortOrder') ?? 99 });
		} catch (err) {
			if (isUniqueViolation(err))
				return fail(400, { error: `${sp.name} already has a class named ${name}.` });
			throw err;
		}
		return { message: `${sp.name} · ${name} added.` };
	},

	updateClass: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const id = int(fd, 'id');
		const name = text(fd, 'name');
		const l = limits(fd);
		if (!id || !name) return fail(400, { error: 'Name the class.' });
		if ('error' in l) return fail(400, { error: l.error });
		try {
			await db
				.update(classes)
				.set({ name, ...l, sortOrder: int(fd, 'sortOrder') ?? 0 })
				.where(and(eq(classes.id, id), eq(classes.fairId, fair.id)));
		} catch (err) {
			if (isUniqueViolation(err))
				return fail(400, { error: `There is already a class named ${name}.` });
			throw err;
		}
		return { message: `${name} saved. Animals already weighed keep their class until re-weighed.` };
	},

	deleteClass: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const id = int(await event.request.formData(), 'id');
		if (!id) return fail(400, { error: 'Bad request.' });
		await db.delete(classes).where(and(eq(classes.id, id), eq(classes.fairId, fair.id)));
		return {
			message: 'Class deleted. Its animals will be placed in a class at their next weigh-in.'
		};
	}
};
