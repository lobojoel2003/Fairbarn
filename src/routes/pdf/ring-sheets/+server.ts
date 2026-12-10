import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { animals, classes, exhibitors, species } from '#lib/server/db/schema.ts';
import { requireFair } from '#lib/server/fair.ts';
import { requireAny } from '#lib/server/guard.ts';
import { pdfResponse } from '#lib/server/pdf/common.ts';
import { classSheetsPdf, type ClassSheet } from '#lib/server/pdf/documents.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireAny(event, ['ring', 'entries']);
	const fair = await requireFair();
	const speciesId = Number(event.url.searchParams.get('species')) || null;
	const classId = Number(event.url.searchParams.get('class')) || null;

	const filters: SQL[] = [eq(classes.fairId, fair.id)];
	if (speciesId) filters.push(eq(classes.speciesId, speciesId));
	if (classId) filters.push(eq(classes.id, classId));
	const classRows = await db
		.select({ c: classes, species: species.name })
		.from(classes)
		.innerJoin(species, eq(species.id, classes.speciesId))
		.where(and(...filters))
		.orderBy(asc(species.sortOrder), asc(classes.sortOrder));

	const ids = classRows.map((r) => r.c.id);
	const animalRows = ids.length
		? await db
				.select({ a: animals, e: exhibitors })
				.from(animals)
				.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
				.where(and(inArray(animals.classId, ids), eq(animals.status, 'weighed')))
		: [];

	const sheets: ClassSheet[] = classRows
		.map((r) => ({
			species: r.species,
			className: r.c.name,
			minWeight: r.c.minWeight,
			maxWeight: r.c.maxWeight,
			animals: animalRows
				.filter((x) => x.a.classId === r.c.id)
				.map((x) => ({
					earTag: x.a.earTag,
					exhibitorNumber: x.e.number,
					exhibitorName: `${x.e.firstName} ${x.e.lastName}`,
					club: x.e.club,
					breed: x.a.breed,
					weight: x.a.weight,
					placing: x.a.placing
				}))
		}))
		.filter((s) => s.animals.length > 0);

	return pdfResponse(
		await classSheetsPdf(fair, sheets),
		`${fair.year}-ring-sheets.pdf`,
		event.url.searchParams.has('download')
	);
};
