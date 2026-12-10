import { and, asc, eq, sql } from 'drizzle-orm';
import type { EntryRow } from '#lib/domain/entries-import.ts';
import { exhibitorKey } from '#lib/domain/entries-import.ts';
import { normalizeTag } from '#lib/domain/format.ts';
import { db } from './db';
import { animals, classes, exhibitors, species } from './db/schema';
import { audit } from './fair';

export async function nextExhibitorNumber(fairId: number): Promise<number> {
	const [row] = await db
		.select({ max: sql<number | null>`max(${exhibitors.number})` })
		.from(exhibitors)
		.where(eq(exhibitors.fairId, fairId));
	return (row?.max ?? 100) + 1;
}

export async function speciesWithClasses(fairId: number) {
	const sp = await db
		.select()
		.from(species)
		.where(eq(species.fairId, fairId))
		.orderBy(asc(species.sortOrder), asc(species.name));
	const cl = await db
		.select()
		.from(classes)
		.where(eq(classes.fairId, fairId))
		.orderBy(asc(classes.sortOrder), asc(classes.name));
	return sp.map((s) => ({ ...s, classes: cl.filter((c) => c.speciesId === s.id) }));
}

export async function tagInUse(fairId: number, tag: string, exceptAnimalId?: number) {
	const [row] = await db
		.select({ id: animals.id })
		.from(animals)
		.where(and(eq(animals.fairId, fairId), eq(animals.earTag, normalizeTag(tag))));
	return Boolean(row && row.id !== exceptAnimalId);
}

/**
 * Import spreadsheet rows. Exhibitors are matched by number, then by name; species by name
 * (created when missing); classes by name within the species. Existing ear tags are skipped.
 */
export async function importEntries(fairId: number, rows: EntryRow[], userId: number | null) {
	return db.transaction(async (tx) => {
		const exRows = await tx.select().from(exhibitors).where(eq(exhibitors.fairId, fairId));
		const spRows = await tx.select().from(species).where(eq(species.fairId, fairId));
		const clRows = await tx.select().from(classes).where(eq(classes.fairId, fairId));
		const tags = new Set(
			(await tx.select({ t: animals.earTag }).from(animals).where(eq(animals.fairId, fairId))).map(
				(r) => r.t
			)
		);

		const byNumber = new Map(exRows.map((e) => [e.number, e]));
		const byName = new Map(exRows.map((e) => [exhibitorKey(e.firstName, e.lastName), e]));
		const speciesByName = new Map(spRows.map((s) => [s.name.toLowerCase(), s]));
		let nextNumber = Math.max(100, ...exRows.map((e) => e.number)) + 1;
		const result = {
			exhibitorsCreated: 0,
			animalsCreated: 0,
			speciesCreated: [] as string[],
			skippedTags: [] as string[]
		};

		for (const row of rows) {
			if (tags.has(row.earTag)) {
				result.skippedTags.push(row.earTag);
				continue;
			}
			let ex =
				(row.exhibitorNumber ? byNumber.get(row.exhibitorNumber) : undefined) ??
				byName.get(exhibitorKey(row.firstName, row.lastName));
			if (!ex) {
				const number = row.exhibitorNumber ?? nextNumber++;
				[ex] = await tx
					.insert(exhibitors)
					.values({
						fairId,
						number,
						firstName: row.firstName,
						lastName: row.lastName,
						club: row.club,
						clubType: row.clubType,
						age: row.age,
						guardian: row.guardian,
						phone: row.phone,
						email: row.email,
						address: row.address,
						city: row.city,
						state: row.state,
						zip: row.zip
					})
					.returning();
				nextNumber = Math.max(nextNumber, number + 1);
				byNumber.set(ex.number, ex);
				byName.set(exhibitorKey(ex.firstName, ex.lastName), ex);
				result.exhibitorsCreated++;
			}
			let sp = speciesByName.get(row.species.toLowerCase());
			if (!sp) {
				[sp] = await tx
					.insert(species)
					.values({ fairId, name: row.species, sortOrder: speciesByName.size + 1 })
					.returning();
				speciesByName.set(sp.name.toLowerCase(), sp);
				result.speciesCreated.push(sp.name);
			}
			const cls = row.className
				? clRows.find(
						(c) => c.speciesId === sp.id && c.name.toLowerCase() === row.className!.toLowerCase()
					)
				: undefined;
			await tx.insert(animals).values({
				fairId,
				exhibitorId: ex.id,
				speciesId: sp.id,
				classId: cls?.id ?? null,
				earTag: row.earTag,
				breed: row.breed,
				description: row.description
			});
			tags.add(row.earTag);
			result.animalsCreated++;
		}
		await audit({
			fairId,
			userId,
			action: 'entries.import',
			entity: 'animals',
			detail: { animals: result.animalsCreated, exhibitors: result.exhibitorsCreated }
		});
		return result;
	});
}
