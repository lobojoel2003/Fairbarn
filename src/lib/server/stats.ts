import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { addons, animals, auditLog, classes, exhibitors, lots, payments, users } from './db/schema';

const count = sql<number>`cast(count(*) as integer)`;

export async function fairStats(fairId: number) {
	const [[ex], animalRows, [cls], lotRows, [addon], [paid]] = await Promise.all([
		db.select({ n: count }).from(exhibitors).where(eq(exhibitors.fairId, fairId)),
		db
			.select({
				status: animals.status,
				n: count,
				placed: sql<number>`cast(count(${animals.placing}) as integer)`
			})
			.from(animals)
			.where(eq(animals.fairId, fairId))
			.groupBy(animals.status),
		db
			.select({
				total: count,
				placed: sql<number>`cast(count(${classes.placingsUpdatedAt}) as integer)`
			})
			.from(classes)
			.where(
				and(
					eq(classes.fairId, fairId),
					sql`exists (select 1 from ${animals} where ${animals.classId} = ${classes.id} and ${animals.status} = 'weighed')`
				)
			),
		db
			.select({
				status: lots.status,
				n: count,
				gross: sql<number>`coalesce(sum(${lots.grossCents}), 0)::float8`
			})
			.from(lots)
			.where(eq(lots.fairId, fairId))
			.groupBy(lots.status),
		db
			.select({
				confirmed: sql<number>`coalesce(sum(${addons.amountCents}) filter (where ${addons.status} = 'confirmed'), 0)::float8`,
				confirmedCount: sql<number>`cast(count(*) filter (where ${addons.status} = 'confirmed') as integer)`,
				pending: sql<number>`cast(count(*) filter (where ${addons.status} = 'pending') as integer)`
			})
			.from(addons)
			.where(eq(addons.fairId, fairId)),
		db
			.select({ total: sql<number>`coalesce(sum(${payments.amountCents}), 0)::float8` })
			.from(payments)
			.where(eq(payments.fairId, fairId))
	]);

	const byStatus = (s: string) => animalRows.find((r) => r.status === s)?.n ?? 0;
	const lotBy = (s: string) => lotRows.find((r) => r.status === s);
	const animalsTotal = animalRows.reduce((a, r) => a + r.n, 0);
	return {
		exhibitors: ex?.n ?? 0,
		animals: animalsTotal,
		entered: byStatus('entered'),
		weighed: byStatus('weighed'),
		outOfLimits: byStatus('out_of_limits'),
		scratched: byStatus('scratched') + byStatus('disqualified'),
		classesWithAnimals: cls?.total ?? 0,
		classesPlaced: cls?.placed ?? 0,
		lots: lotRows.reduce((a, r) => a + r.n, 0),
		sold: lotBy('sold')?.n ?? 0,
		noSale: lotBy('no_sale')?.n ?? 0,
		grossCents: Number(lotBy('sold')?.gross ?? 0),
		addonCents: Number(addon?.confirmed ?? 0),
		addonCount: addon?.confirmedCount ?? 0,
		pendingAddons: addon?.pending ?? 0,
		paidCents: Number(paid?.total ?? 0)
	};
}

export async function recentActivity(fairId: number, limit = 12) {
	return db
		.select({
			id: auditLog.id,
			action: auditLog.action,
			entity: auditLog.entity,
			detail: auditLog.detail,
			createdAt: auditLog.createdAt,
			user: users.name
		})
		.from(auditLog)
		.leftJoin(users, eq(users.id, auditLog.userId))
		.where(eq(auditLog.fairId, fairId))
		.orderBy(desc(auditLog.createdAt))
		.limit(limit);
}
