import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { buildSaleOrder, type SaleCandidate } from '#lib/domain/sale-order.ts';
import { buyerShares, lotGrossCents, type PriceBasis } from '#lib/domain/settlement.ts';
import { db } from './db';
import { animals, classes, fairs, lotBuyers, lots, saleState, species } from './db/schema';
import { publishBoard } from './events';
import { audit } from './fair';

export class SaleError extends Error {}

/**
 * (Re)build the sale order from weigh-ins and placings. Lots that already sold keep their
 * place at the top in their existing order; unsold lots are rebuilt from scratch.
 */
export async function generateSaleOrder(fairId: number, userId: number | null) {
	return db
		.transaction(async (tx) => {
			const [fair] = await tx.select().from(fairs).where(eq(fairs.id, fairId));
			if (!fair) throw new SaleError('Fair not found');

			const [speciesRows, classRows, animalRows, existing] = await Promise.all([
				tx.select().from(species).where(eq(species.fairId, fairId)),
				tx.select().from(classes).where(eq(classes.fairId, fairId)),
				tx.select().from(animals).where(eq(animals.fairId, fairId)),
				tx.select().from(lots).where(eq(lots.fairId, fairId)).orderBy(asc(lots.lotNumber))
			]);

			const settled = existing.filter((l) => l.status !== 'pending');
			const settledAnimalIds = new Set(settled.map((l) => l.animalId));
			const candidates: SaleCandidate[] = animalRows
				.filter((a) => !settledAnimalIds.has(a.id))
				.map((a) => ({
					animalId: a.id,
					exhibitorId: a.exhibitorId,
					speciesId: a.speciesId,
					classId: a.classId,
					earTag: a.earTag,
					status: a.status,
					placing: a.placing,
					champion: a.champion
				}));

			// Exhibitors who already sold use up part of their sale limit.
			const soldPerExhibitor = new Map<number, number>();
			for (const l of settled) {
				const a = animalRows.find((x) => x.id === l.animalId);
				if (a && l.status === 'sold')
					soldPerExhibitor.set(a.exhibitorId, (soldPerExhibitor.get(a.exhibitorId) ?? 0) + 1);
			}
			const { ordered, excluded } = buildSaleOrder(candidates, {
				speciesOrder: new Map(speciesRows.map((s) => [s.id, s.sortOrder])),
				classOrder: new Map(
					classRows.map((c) => {
						const sp = speciesRows.find((s) => s.id === c.speciesId);
						return [c.id, (sp?.sortOrder ?? 0) * 10000 + c.sortOrder];
					})
				),
				maxLotsPerExhibitor: fair.maxLotsPerExhibitor,
				alreadySold: soldPerExhibitor
			});

			// Remove unsold lots, then renumber: settled lots first (by old number), then new order.
			const pendingIds = existing.filter((l) => l.status === 'pending').map((l) => l.id);
			if (pendingIds.length) {
				await tx
					.update(saleState)
					.set({ currentLotId: null, currentBidCents: null })
					.where(and(eq(saleState.fairId, fairId), inArray(saleState.currentLotId, pendingIds)));
				await tx.delete(lots).where(inArray(lots.id, pendingIds));
			}
			// Shift settled lots out of the way to avoid unique collisions while renumbering.
			if (settled.length) {
				await tx
					.update(lots)
					.set({ lotNumber: sql`${lots.lotNumber} + 1000000` })
					.where(eq(lots.fairId, fairId));
				let n = 1;
				for (const l of settled) {
					await tx.update(lots).set({ lotNumber: n++ }).where(eq(lots.id, l.id));
				}
			}
			const speciesById = new Map(speciesRows.map((s) => [s.id, s]));
			const start = settled.length + 1;
			if (ordered.length) {
				await tx.insert(lots).values(
					ordered.map((c, i) => ({
						fairId,
						animalId: c.animalId,
						lotNumber: start + i,
						priceBasis: speciesById.get(c.speciesId)?.priceBasis ?? 'per_lb'
					}))
				);
			}
			await audit({
				fairId,
				userId,
				action: 'sale_order.generate',
				entity: 'lots',
				detail: { lots: ordered.length, kept: settled.length, excluded: excluded.length }
			});
			return { created: ordered.length, kept: settled.length, excluded };
		})
		.finally(() => publishBoard(fairId));
}

/** Put pending lots in a new order. Sold lots keep their numbers. */
export async function reorderLots(fairId: number, orderedLotIds: number[]) {
	await db.transaction(async (tx) => {
		const all = await tx
			.select()
			.from(lots)
			.where(eq(lots.fairId, fairId))
			.orderBy(asc(lots.lotNumber));
		const pending = all.filter((l) => l.status === 'pending');
		const pendingIds = new Set(pending.map((l) => l.id));
		const requested = orderedLotIds.filter((id) => pendingIds.has(id));
		if (requested.length !== pending.length)
			throw new SaleError('The lot list changed. Reload and try again.');
		const numbers = pending.map((l) => l.lotNumber).sort((a, b) => a - b);
		await tx
			.update(lots)
			.set({ lotNumber: sql`${lots.lotNumber} + 1000000` })
			.where(inArray(lots.id, requested));
		for (let i = 0; i < requested.length; i++) {
			await tx.update(lots).set({ lotNumber: numbers[i] }).where(eq(lots.id, requested[i]));
		}
	});
	await publishBoard(fairId);
}

export async function recordSale(input: {
	fairId: number;
	lotId: number;
	priceBasis: PriceBasis;
	bidCents: number;
	buyerIds: number[];
	userId: number | null;
}) {
	const result = await db.transaction(async (tx) => {
		const [lot] = await tx
			.select({ lot: lots, weight: animals.weight })
			.from(lots)
			.innerJoin(animals, eq(animals.id, lots.animalId))
			.where(and(eq(lots.id, input.lotId), eq(lots.fairId, input.fairId)));
		if (!lot) throw new SaleError('Lot not found.');
		if (input.priceBasis === 'per_lb' && !lot.weight) {
			throw new SaleError('This animal has no weight on record, so it cannot sell by the pound.');
		}
		const grossCents = lotGrossCents(input.priceBasis, input.bidCents, lot.weight);
		const shares = buyerShares(grossCents, input.buyerIds);

		await tx
			.update(lots)
			.set({
				status: 'sold',
				priceBasis: input.priceBasis,
				bidCents: input.bidCents,
				saleWeight: lot.weight,
				grossCents,
				soldAt: lot.lot.soldAt ?? new Date()
			})
			.where(eq(lots.id, input.lotId));
		await tx.delete(lotBuyers).where(eq(lotBuyers.lotId, input.lotId));
		await tx.insert(lotBuyers).values(shares.map((s) => ({ lotId: input.lotId, ...s })));
		await tx
			.insert(saleState)
			.values({ fairId: input.fairId, currentLotId: input.lotId, currentBidCents: input.bidCents })
			.onConflictDoUpdate({
				target: saleState.fairId,
				set: { currentBidCents: input.bidCents, updatedAt: new Date() },
				where: eq(saleState.currentLotId, input.lotId)
			});
		return { grossCents, shares, previous: lot.lot };
	});
	await audit({
		fairId: input.fairId,
		userId: input.userId,
		action: result.previous.status === 'sold' ? 'lot.resold' : 'lot.sold',
		entity: 'lot',
		entityId: input.lotId,
		detail: {
			lotNumber: result.previous.lotNumber,
			bidCents: input.bidCents,
			priceBasis: input.priceBasis,
			grossCents: result.grossCents,
			buyers: input.buyerIds,
			previousGrossCents: result.previous.grossCents
		}
	});
	await publishBoard(input.fairId);
	return result;
}

/** Undo a hammer: back to pending, buyers removed. Add-ons stay attached to the lot. */
export async function reopenLot(fairId: number, lotId: number, userId: number | null) {
	await db.transaction(async (tx) => {
		await tx.delete(lotBuyers).where(eq(lotBuyers.lotId, lotId));
		await tx
			.update(lots)
			.set({ status: 'pending', bidCents: null, grossCents: null, saleWeight: null, soldAt: null })
			.where(and(eq(lots.id, lotId), eq(lots.fairId, fairId)));
	});
	await audit({ fairId, userId, action: 'lot.reopened', entity: 'lot', entityId: lotId });
	await publishBoard(fairId);
}

export async function markNoSale(fairId: number, lotId: number, userId: number | null) {
	await db.transaction(async (tx) => {
		await tx.delete(lotBuyers).where(eq(lotBuyers.lotId, lotId));
		await tx
			.update(lots)
			.set({
				status: 'no_sale',
				bidCents: null,
				grossCents: null,
				saleWeight: null,
				soldAt: new Date()
			})
			.where(and(eq(lots.id, lotId), eq(lots.fairId, fairId)));
	});
	await audit({ fairId, userId, action: 'lot.no_sale', entity: 'lot', entityId: lotId });
	await publishBoard(fairId);
}

export async function setBoardLot(fairId: number, lotId: number | null) {
	await db
		.insert(saleState)
		.values({ fairId, currentLotId: lotId, currentBidCents: null })
		.onConflictDoUpdate({
			target: saleState.fairId,
			set: { currentLotId: lotId, currentBidCents: null, updatedAt: new Date() }
		});
	await publishBoard(fairId);
}

export async function setBoardBid(fairId: number, bidCents: number | null) {
	await db
		.insert(saleState)
		.values({ fairId, currentBidCents: bidCents })
		.onConflictDoUpdate({
			target: saleState.fairId,
			set: { currentBidCents: bidCents, updatedAt: new Date() }
		});
	await publishBoard(fairId);
}

export async function setBoardMessage(fairId: number, message: string | null) {
	await db
		.insert(saleState)
		.values({ fairId, message })
		.onConflictDoUpdate({ target: saleState.fairId, set: { message, updatedAt: new Date() } });
	await publishBoard(fairId);
}

/** Next pending lot after the given lot number, for auto-advance after the hammer. */
export async function nextPendingLot(fairId: number, afterNumber: number) {
	const [next] = await db
		.select({ id: lots.id })
		.from(lots)
		.where(
			and(
				eq(lots.fairId, fairId),
				eq(lots.status, 'pending'),
				sql`${lots.lotNumber} > ${afterNumber}`
			)
		)
		.orderBy(asc(lots.lotNumber))
		.limit(1);
	return next?.id ?? null;
}
