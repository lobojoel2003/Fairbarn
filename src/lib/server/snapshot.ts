import { asc, eq, sql } from 'drizzle-orm';
import { normalizeTag } from '#lib/domain/format.ts';
import type { ShowSnapshot } from '#lib/types.ts';
import { db } from './db';
import { animals, classes, exhibitors, species } from './db/schema';

export async function showSnapshot(fairId: number): Promise<ShowSnapshot> {
	const [sp, cl, an] = await Promise.all([
		db
			.select({
				id: species.id,
				name: species.name,
				weightStep: species.weightStep,
				sortOrder: species.sortOrder
			})
			.from(species)
			.where(eq(species.fairId, fairId))
			.orderBy(asc(species.sortOrder)),
		db
			.select({
				id: classes.id,
				speciesId: classes.speciesId,
				name: classes.name,
				minWeight: classes.minWeight,
				maxWeight: classes.maxWeight,
				sortOrder: classes.sortOrder
			})
			.from(classes)
			.where(eq(classes.fairId, fairId))
			.orderBy(asc(classes.sortOrder)),
		db
			.select({
				id: animals.id,
				earTag: animals.earTag,
				breed: animals.breed,
				speciesId: animals.speciesId,
				classId: animals.classId,
				status: animals.status,
				weight: animals.weight,
				weighedAt: animals.weighedAt,
				placing: animals.placing,
				champion: animals.champion,
				exhibitorNumber: exhibitors.number,
				exhibitorName: sql<string>`${exhibitors.firstName} || ' ' || ${exhibitors.lastName}`,
				club: exhibitors.club
			})
			.from(animals)
			.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
			.where(eq(animals.fairId, fairId))
			.orderBy(asc(animals.earTag))
	]);
	return {
		fairId,
		generatedAt: new Date().toISOString(),
		species: sp,
		classes: cl,
		animals: an.map((a) => ({
			...a,
			tagKey: normalizeTag(a.earTag),
			weighedAt: a.weighedAt?.toISOString() ?? null
		}))
	};
}
