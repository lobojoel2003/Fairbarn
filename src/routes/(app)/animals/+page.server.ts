import { and, asc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { animals, classes, exhibitors, lots, species } from '#lib/server/db/schema.ts';
import { speciesWithClasses } from '#lib/server/entries.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { PageServerLoad } from './$types';

const statuses = ['entered', 'weighed', 'out_of_limits', 'scratched', 'disqualified'] as const;

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'entries');
	const fair = await requireFair();
	const sp = Number(event.url.searchParams.get('species')) || null;
	const statusParam = event.url.searchParams.get('status');
	const status = statuses.find((s) => s === statusParam) ?? null;
	const q = event.url.searchParams.get('q')?.trim() ?? '';
	const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;

	const filters: SQL[] = [eq(animals.fairId, fair.id)];
	if (sp) filters.push(eq(animals.speciesId, sp));
	if (status) filters.push(eq(animals.status, status));
	if (q) {
		filters.push(
			or(
				ilike(animals.earTag, like),
				ilike(exhibitors.firstName, like),
				ilike(exhibitors.lastName, like),
				sql`${exhibitors.firstName} || ' ' || ${exhibitors.lastName} ilike ${like}`
			)!
		);
	}

	const rows = await db
		.select({
			id: animals.id,
			earTag: animals.earTag,
			breed: animals.breed,
			status: animals.status,
			weight: animals.weight,
			placing: animals.placing,
			champion: animals.champion,
			species: species.name,
			className: classes.name,
			exhibitorId: exhibitors.id,
			exhibitorName: sql<string>`${exhibitors.firstName} || ' ' || ${exhibitors.lastName}`,
			lotNumber: lots.lotNumber
		})
		.from(animals)
		.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
		.innerJoin(species, eq(species.id, animals.speciesId))
		.leftJoin(classes, eq(classes.id, animals.classId))
		.leftJoin(lots, eq(lots.animalId, animals.id))
		.where(and(...filters))
		.orderBy(
			asc(species.sortOrder),
			asc(classes.sortOrder),
			asc(animals.placing),
			asc(animals.earTag)
		)
		.limit(1000);

	return {
		animals: rows,
		species: await speciesWithClasses(fair.id),
		filter: { species: sp, status, q }
	};
};
