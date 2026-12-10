import { fail, redirect } from '@sveltejs/kit';
import { and, asc, eq, ilike, or, sql } from 'drizzle-orm';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { animals, exhibitors, lots } from '#lib/server/db/schema.ts';
import { nextExhibitorNumber } from '#lib/server/entries.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, isUniqueViolation, optText, text } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'entries');
	const fair = await requireFair();
	const q = event.url.searchParams.get('q')?.trim() ?? '';
	const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
	const rows = await db
		.select({
			id: exhibitors.id,
			number: exhibitors.number,
			firstName: exhibitors.firstName,
			lastName: exhibitors.lastName,
			club: exhibitors.club,
			clubType: exhibitors.clubType,
			age: exhibitors.age,
			animals: sql<number>`cast(count(distinct ${animals.id}) as integer)`,
			weighed: sql<number>`cast(count(distinct ${animals.id}) filter (where ${animals.status} = 'weighed') as integer)`,
			sold: sql<number>`cast(count(distinct ${lots.id}) filter (where ${lots.status} = 'sold') as integer)`
		})
		.from(exhibitors)
		.leftJoin(animals, eq(animals.exhibitorId, exhibitors.id))
		.leftJoin(lots, eq(lots.animalId, animals.id))
		.where(
			and(
				eq(exhibitors.fairId, fair.id),
				q
					? or(
							ilike(exhibitors.firstName, like),
							ilike(exhibitors.lastName, like),
							ilike(exhibitors.club, like),
							sql`${exhibitors.firstName} || ' ' || ${exhibitors.lastName} ilike ${like}`,
							sql`cast(${exhibitors.number} as text) = ${q}`,
							sql`exists (select 1 from ${animals} a where a.exhibitor_id = ${exhibitors.id} and a.ear_tag ilike ${like})`
						)
					: undefined
			)
		)
		.groupBy(exhibitors.id)
		.orderBy(asc(exhibitors.lastName), asc(exhibitors.firstName));
	return { exhibitors: rows, q, nextNumber: await nextExhibitorNumber(fair.id) };
};

export const actions: Actions = {
	create: async (event) => {
		requireUser(event, 'entries');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const values = {
			number: int(fd, 'number'),
			firstName: text(fd, 'firstName'),
			lastName: text(fd, 'lastName'),
			club: optText(fd, 'club'),
			clubType: (['4-H', 'FFA', 'Other'].includes(text(fd, 'clubType'))
				? text(fd, 'clubType')
				: '4-H') as '4-H' | 'FFA' | 'Other'
		};
		if (!values.firstName || !values.lastName)
			return fail(400, { error: 'First and last name are required.', values });
		if (!values.number || values.number < 1)
			return fail(400, { error: 'Exhibitor number must be a positive whole number.', values });
		try {
			const [row] = await db
				.insert(exhibitors)
				.values({ fairId: fair.id, ...values, number: values.number })
				.returning({ id: exhibitors.id });
			redirect(303, `/exhibitors/${row.id}?new=1`);
		} catch (err) {
			if (isUniqueViolation(err))
				return fail(400, { error: `Exhibitor number ${values.number} is taken.`, values });
			throw err;
		}
	}
};
