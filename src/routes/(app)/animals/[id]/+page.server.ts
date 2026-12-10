import { error, fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { normalizeTag } from '#lib/domain/format.ts';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import {
	animals,
	classes,
	exhibitors,
	lots,
	species,
	users,
	weighIns
} from '#lib/server/db/schema.ts';
import { speciesWithClasses, tagInUse } from '#lib/server/entries.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, num, optText, text } from '#lib/server/forms.ts';
import { applySyncOps } from '#lib/server/sync.ts';
import type { Actions, PageServerLoad } from './$types';

async function getAnimal(fairId: number, id: number) {
	const [row] = await db
		.select()
		.from(animals)
		.where(and(eq(animals.id, id), eq(animals.fairId, fairId)));
	if (!row) error(404, 'Animal not found.');
	return row;
}

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'entries');
	const fair = await requireFair();
	const animal = await getAnimal(fair.id, Number(event.params.id));
	const [exhibitor] = await db
		.select()
		.from(exhibitors)
		.where(eq(exhibitors.id, animal.exhibitorId));
	const [lot] = await db.select().from(lots).where(eq(lots.animalId, animal.id));
	const history = await db
		.select({ w: weighIns, className: classes.name, by: users.name })
		.from(weighIns)
		.leftJoin(classes, eq(classes.id, weighIns.classId))
		.leftJoin(users, eq(users.id, weighIns.recordedBy))
		.where(eq(weighIns.animalId, animal.id))
		.orderBy(desc(weighIns.recordedAt));
	const [sp] = await db.select().from(species).where(eq(species.id, animal.speciesId));
	return {
		animal,
		exhibitor,
		lot: lot ?? null,
		history,
		species: await speciesWithClasses(fair.id),
		speciesName: sp?.name ?? ''
	};
};

export const actions: Actions = {
	update: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const animal = await getAnimal(fair.id, Number(event.params.id));
		const fd = await event.request.formData();
		const earTag = normalizeTag(text(fd, 'earTag'));
		const speciesId = int(fd, 'speciesId');
		if (!earTag || !speciesId) return fail(400, { error: 'Ear tag and species are required.' });
		if (await tagInUse(fair.id, earTag, animal.id))
			return fail(400, { error: `Ear tag ${earTag} belongs to another animal.` });
		let classId = int(fd, 'classId');
		if (classId) {
			const [cls] = await db
				.select()
				.from(classes)
				.where(and(eq(classes.id, classId), eq(classes.speciesId, speciesId)));
			if (!cls) classId = null;
		}
		const placing = int(fd, 'placing');
		await db
			.update(animals)
			.set({
				earTag,
				speciesId,
				classId,
				breed: optText(fd, 'breed'),
				description: optText(fd, 'description'),
				notes: optText(fd, 'notes', 2000),
				placing: placing && placing > 0 ? placing : null,
				updatedAt: new Date()
			})
			.where(eq(animals.id, animal.id));
		return { message: 'Animal saved.' };
	},

	weigh: async (event) => {
		const user = requireUser(event, 'scale');
		const fair = await requireFair();
		const animal = await getAnimal(fair.id, Number(event.params.id));
		const fd = await event.request.formData();
		const weight = num(fd, 'weight');
		if (!weight || weight <= 0) return fail(400, { error: 'Enter a weight.' });
		const [result] = await applySyncOps(
			fair.id,
			[
				{
					kind: 'weigh',
					opId: crypto.randomUUID(),
					at: new Date().toISOString(),
					animalId: animal.id,
					weight,
					device: 'office'
				}
			],
			user
		);
		if (!result.ok) return fail(400, { error: result.error ?? 'Could not record weight.' });
		return { message: result.weigh?.message ?? 'Weight recorded.' };
	}
};
