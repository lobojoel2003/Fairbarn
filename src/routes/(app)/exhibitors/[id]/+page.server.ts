import { error, fail, redirect } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { normalizeTag } from '#lib/domain/format.ts';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { animals, classes, exhibitors, lots, species } from '#lib/server/db/schema.ts';
import { speciesWithClasses, tagInUse } from '#lib/server/entries.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, isUniqueViolation, optText, text } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

async function getExhibitor(fairId: number, id: number) {
	const [ex] = await db
		.select()
		.from(exhibitors)
		.where(and(eq(exhibitors.id, id), eq(exhibitors.fairId, fairId)));
	if (!ex) error(404, 'Exhibitor not found.');
	return ex;
}

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'entries');
	const fair = await requireFair();
	const ex = await getExhibitor(fair.id, Number(event.params.id));
	const rows = await db
		.select({ animal: animals, species: species.name, className: classes.name, lot: lots })
		.from(animals)
		.innerJoin(species, eq(species.id, animals.speciesId))
		.leftJoin(classes, eq(classes.id, animals.classId))
		.leftJoin(lots, eq(lots.animalId, animals.id))
		.where(eq(animals.exhibitorId, ex.id))
		.orderBy(asc(species.sortOrder), asc(animals.earTag));
	return {
		exhibitor: ex,
		animals: rows,
		species: await speciesWithClasses(fair.id),
		isNew: event.url.searchParams.has('new')
	};
};

const clubTypes = ['4-H', 'FFA', 'Other'] as const;

export const actions: Actions = {
	update: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const ex = await getExhibitor(fair.id, Number(event.params.id));
		const fd = await event.request.formData();
		const number = int(fd, 'number');
		const firstName = text(fd, 'firstName');
		const lastName = text(fd, 'lastName');
		if (!firstName || !lastName || !number)
			return fail(400, { error: 'Number, first and last name are required.' });
		const clubType = clubTypes.find((c) => c === text(fd, 'clubType')) ?? '4-H';
		try {
			await db
				.update(exhibitors)
				.set({
					number,
					firstName,
					lastName,
					club: optText(fd, 'club'),
					clubType,
					age: int(fd, 'age'),
					guardian: optText(fd, 'guardian'),
					phone: optText(fd, 'phone'),
					email: optText(fd, 'email'),
					address: optText(fd, 'address'),
					city: optText(fd, 'city'),
					state: optText(fd, 'state'),
					zip: optText(fd, 'zip')
				})
				.where(eq(exhibitors.id, ex.id));
		} catch (err) {
			if (isUniqueViolation(err))
				return fail(400, { error: `Exhibitor number ${number} is taken.` });
			throw err;
		}
		return { message: 'Exhibitor saved.' };
	},

	addAnimal: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const ex = await getExhibitor(fair.id, Number(event.params.id));
		const fd = await event.request.formData();
		const speciesId = int(fd, 'speciesId');
		const earTag = normalizeTag(text(fd, 'earTag'));
		const classId = int(fd, 'classId');
		if (!speciesId || !earTag) return fail(400, { error: 'Species and ear tag are required.' });
		if (await tagInUse(fair.id, earTag))
			return fail(400, { error: `Ear tag ${earTag} is already entered.` });
		await db.insert(animals).values({
			fairId: fair.id,
			exhibitorId: ex.id,
			speciesId,
			classId,
			earTag,
			breed: optText(fd, 'breed'),
			description: optText(fd, 'description')
		});
		return { message: `Animal ${earTag} added.` };
	},

	status: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const animalId = int(fd, 'animalId');
		const status = text(fd, 'status');
		if (!animalId || !['scratched', 'disqualified', 'reinstate'].includes(status))
			return fail(400, { error: 'Bad request.' });
		const [animal] = await db
			.select()
			.from(animals)
			.where(and(eq(animals.id, animalId), eq(animals.fairId, fair.id)));
		if (!animal) return fail(404, { error: 'Animal not found.' });
		const next =
			status === 'reinstate'
				? animal.weight === null
					? 'entered'
					: 'weighed'
				: (status as 'scratched' | 'disqualified');
		await db
			.update(animals)
			.set({ status: next, updatedAt: new Date() })
			.where(eq(animals.id, animalId));
		return {
			message:
				status === 'reinstate'
					? 'Animal reinstated. Re-weigh it if it was out of limits.'
					: `Animal ${status}.`
		};
	},

	deleteAnimal: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const animalId = int(fd, 'animalId');
		if (!animalId) return fail(400, { error: 'Bad request.' });
		const [lot] = await db.select().from(lots).where(eq(lots.animalId, animalId));
		if (lot && lot.status !== 'pending')
			return fail(400, {
				error: 'This animal already went through the sale ring; scratch it instead.'
			});
		await db.delete(animals).where(and(eq(animals.id, animalId), eq(animals.fairId, fair.id)));
		return { message: 'Animal removed.' };
	},

	delete: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const ex = await getExhibitor(fair.id, Number(event.params.id));
		const sold = await db
			.select({ id: lots.id })
			.from(lots)
			.innerJoin(animals, eq(animals.id, lots.animalId))
			.where(and(eq(animals.exhibitorId, ex.id), eq(lots.status, 'sold')));
		if (sold.length)
			return fail(400, { error: 'This exhibitor has sold lots and cannot be deleted.' });
		await db.delete(exhibitors).where(eq(exhibitors.id, ex.id));
		redirect(303, '/exhibitors');
	}
};
