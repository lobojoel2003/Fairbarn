import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { BoardLot, BoardSnapshot } from '#lib/types.ts';
import { fullName } from '#lib/domain/format.ts';
import { db } from './db';
import {
	addons,
	animals,
	buyers,
	classes,
	exhibitors,
	fairs,
	lotBuyers,
	lots,
	saleState,
	species
} from './db/schema';

const lotColumns = {
	lotId: lots.id,
	lotNumber: lots.lotNumber,
	status: lots.status,
	firstName: exhibitors.firstName,
	lastName: exhibitors.lastName,
	club: exhibitors.club,
	clubType: exhibitors.clubType,
	species: species.name,
	className: classes.name,
	breed: animals.breed,
	earTag: animals.earTag,
	weight: animals.weight,
	saleWeight: lots.saleWeight,
	placing: animals.placing,
	champion: animals.champion,
	priceBasis: lots.priceBasis,
	bidCents: lots.bidCents,
	grossCents: lots.grossCents
};

function lotQuery() {
	return db
		.select(lotColumns)
		.from(lots)
		.innerJoin(animals, eq(animals.id, lots.animalId))
		.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
		.innerJoin(species, eq(species.id, animals.speciesId))
		.leftJoin(classes, eq(classes.id, animals.classId));
}

type LotRow = Awaited<ReturnType<typeof lotQuery>>[number];

async function decorate(rows: LotRow[]): Promise<BoardLot[]> {
	if (rows.length === 0) return [];
	const ids = rows.map((r) => r.lotId);
	const [buyerRows, addonRows] = await Promise.all([
		db
			.select({ lotId: lotBuyers.lotId, name: buyers.name, company: buyers.company })
			.from(lotBuyers)
			.innerJoin(buyers, eq(buyers.id, lotBuyers.buyerId))
			.where(inArray(lotBuyers.lotId, ids))
			.orderBy(asc(lotBuyers.id)),
		db
			.select({
				lotId: addons.lotId,
				count: sql<number>`cast(count(*) as integer)`,
				total: sql<number>`cast(coalesce(sum(${addons.amountCents}), 0) as integer)`
			})
			.from(addons)
			.where(and(inArray(addons.lotId, ids), eq(addons.status, 'confirmed')))
			.groupBy(addons.lotId)
	]);
	return rows.map((r) => {
		const addon = addonRows.find((a) => a.lotId === r.lotId);
		return {
			lotId: r.lotId,
			lotNumber: r.lotNumber,
			status: r.status,
			exhibitorName: fullName(r),
			club: r.club,
			clubType: r.clubType,
			species: r.species,
			className: r.className,
			breed: r.breed,
			earTag: r.earTag,
			weight: r.saleWeight ?? r.weight,
			placing: r.placing,
			champion: r.champion,
			priceBasis: r.priceBasis,
			bidCents: r.bidCents,
			grossCents: r.grossCents,
			buyers: buyerRows.filter((b) => b.lotId === r.lotId).map((b) => b.company || b.name),
			addonCount: addon?.count ?? 0,
			addonCents: addon?.total ?? 0
		};
	});
}

export async function loadBoardLots(lotIds: number[]): Promise<BoardLot[]> {
	if (lotIds.length === 0) return [];
	const rows = await lotQuery().where(inArray(lots.id, lotIds));
	const decorated = await decorate(rows);
	return lotIds.map((id) => decorated.find((d) => d.lotId === id)).filter((d) => d !== undefined);
}

export async function loadBoardSnapshot(fairId: number): Promise<BoardSnapshot | null> {
	const [fair] = await db.select().from(fairs).where(eq(fairs.id, fairId));
	if (!fair) return null;
	const [state] = await db.select().from(saleState).where(eq(saleState.fairId, fairId));

	const [totals] = await db
		.select({
			lots: sql<number>`cast(count(*) as integer)`,
			sold: sql<number>`cast(count(*) filter (where ${lots.status} = 'sold') as integer)`,
			gross: sql<number>`cast(coalesce(sum(${lots.grossCents}) filter (where ${lots.status} = 'sold'), 0) as bigint)::float8`
		})
		.from(lots)
		.where(eq(lots.fairId, fairId));
	const [addonTotal] = await db
		.select({ total: sql<number>`cast(coalesce(sum(${addons.amountCents}), 0) as bigint)::float8` })
		.from(addons)
		.where(and(eq(addons.fairId, fairId), eq(addons.status, 'confirmed')));

	let current: BoardSnapshot['current'] = null;
	let currentNumber = 0;
	if (state?.currentLotId) {
		const [lot] = await loadBoardLots([state.currentLotId]);
		if (lot) {
			currentNumber = lot.lotNumber;
			const bid = lot.status === 'sold' ? lot.bidCents : (state.currentBidCents ?? null);
			current = {
				...lot,
				currentBidCents: bid,
				estimateCents:
					bid === null
						? null
						: lot.priceBasis === 'per_head'
							? bid
							: lot.weight
								? Math.round(bid * lot.weight)
								: null
			};
		}
	}

	const nextRows = await lotQuery()
		.where(
			and(
				eq(lots.fairId, fairId),
				eq(lots.status, 'pending'),
				sql`${lots.lotNumber} > ${currentNumber}`
			)
		)
		.orderBy(asc(lots.lotNumber))
		.limit(6);
	const recentRows = await lotQuery()
		.where(and(eq(lots.fairId, fairId), eq(lots.status, 'sold')))
		.orderBy(desc(lots.soldAt))
		.limit(8);

	const [upNext, recent] = await Promise.all([
		decorate(nextRows.filter((r) => r.lotId !== current?.lotId).slice(0, 5)),
		decorate(recentRows)
	]);

	return {
		fair: { name: fair.name, year: fair.year },
		message: state?.message ?? null,
		addonsOpen: fair.addonsOpen,
		current,
		upNext,
		recent,
		totals: {
			lots: totals?.lots ?? 0,
			sold: totals?.sold ?? 0,
			grossCents: Number(totals?.gross ?? 0),
			addonCents: Number(addonTotal?.total ?? 0)
		},
		updatedAt: (state?.updatedAt ?? new Date()).toISOString()
	};
}
