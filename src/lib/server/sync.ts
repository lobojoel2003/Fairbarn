import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { SyncOp, SyncOpResult } from '#lib/domain/sync.ts';
import { SYNC_BATCH_LIMIT } from '#lib/domain/sync.ts';
import { evaluateWeighIn, roundToStep } from '#lib/domain/weights.ts';
import { can, type Area } from '#lib/domain/permissions.ts';
import type { SessionUser } from './auth';
import { db } from './db';
import { animals, classes, species, syncOps, weighIns } from './db/schema';
import { publishBoard } from './events';

const isoTime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'invalid time');

const opSchema = z.discriminatedUnion('kind', [
	z.object({
		kind: z.literal('weigh'),
		opId: z.uuid(),
		at: isoTime,
		animalId: z.number().int().positive(),
		weight: z.number().positive().max(5000),
		device: z.string().max(100).optional()
	}),
	z.object({
		kind: z.literal('place'),
		opId: z.uuid(),
		at: isoTime,
		classId: z.number().int().positive(),
		order: z.array(z.number().int().positive()).max(500)
	}),
	z.object({
		kind: z.literal('champion'),
		opId: z.uuid(),
		at: isoTime,
		speciesId: z.number().int().positive(),
		grandAnimalId: z.number().int().positive().nullable(),
		reserveAnimalId: z.number().int().positive().nullable()
	})
]);

export const syncRequestSchema = z.object({ ops: z.array(opSchema).max(SYNC_BATCH_LIMIT) });

const areaFor: Record<SyncOp['kind'], Area> = { weigh: 'scale', place: 'ring', champion: 'ring' };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

class OpError extends Error {}

async function applyWeigh(
	tx: Tx,
	fairId: number,
	op: Extract<SyncOp, { kind: 'weigh' }>,
	user: SessionUser
) {
	const [animal] = await tx
		.select()
		.from(animals)
		.where(and(eq(animals.id, op.animalId), eq(animals.fairId, fairId)));
	if (!animal) throw new OpError('Animal not found.');
	if (animal.status === 'scratched' || animal.status === 'disqualified') {
		throw new OpError(`Animal ${animal.earTag} is ${animal.status}.`);
	}
	const [sp] = await tx.select().from(species).where(eq(species.id, animal.speciesId));
	const speciesClasses = await tx
		.select()
		.from(classes)
		.where(eq(classes.speciesId, animal.speciesId));
	const weight = roundToStep(op.weight, sp?.weightStep ?? 1);
	const verdict = evaluateWeighIn({ weight, assignedClassId: animal.classId, speciesClasses });
	const at = new Date(op.at);

	await tx.insert(weighIns).values({
		animalId: animal.id,
		weight,
		inLimits: verdict.inLimits,
		classId: verdict.classId,
		recordedBy: user.id,
		device: op.device ?? null,
		recordedAt: at
	});
	// Only the latest weigh-in (by scale time) decides the animal's weight and status.
	if (!animal.weighedAt || animal.weighedAt <= at) {
		await tx
			.update(animals)
			.set({
				weight,
				weighedAt: at,
				classId: verdict.classId,
				status: verdict.inLimits ? 'weighed' : 'out_of_limits',
				updatedAt: new Date()
			})
			.where(eq(animals.id, animal.id));
	}
	return { inLimits: verdict.inLimits, classId: verdict.classId, message: verdict.message };
}

async function applyPlace(tx: Tx, fairId: number, op: Extract<SyncOp, { kind: 'place' }>) {
	const [cls] = await tx
		.select()
		.from(classes)
		.where(and(eq(classes.id, op.classId), eq(classes.fairId, fairId)));
	if (!cls) throw new OpError('Class not found.');
	const at = new Date(op.at);
	if (cls.placingsUpdatedAt && cls.placingsUpdatedAt > at) return 'stale' as const;

	const members = await tx
		.select({ id: animals.id })
		.from(animals)
		.where(eq(animals.classId, cls.id));
	const memberIds = new Set(members.map((m) => m.id));
	const unknown = op.order.filter((id) => !memberIds.has(id));
	if (unknown.length)
		throw new OpError('Some animals are no longer in this class. Refresh the class list.');
	if (new Set(op.order).size !== op.order.length) throw new OpError('An animal is placed twice.');

	if (memberIds.size) {
		await tx
			.update(animals)
			.set({ placing: null, updatedAt: new Date() })
			.where(eq(animals.classId, cls.id));
	}
	for (let i = 0; i < op.order.length; i++) {
		await tx
			.update(animals)
			.set({ placing: i + 1, updatedAt: new Date() })
			.where(eq(animals.id, op.order[i]));
	}
	await tx.update(classes).set({ placingsUpdatedAt: at }).where(eq(classes.id, cls.id));
	return 'applied' as const;
}

async function applyChampion(tx: Tx, fairId: number, op: Extract<SyncOp, { kind: 'champion' }>) {
	if (op.grandAnimalId !== null && op.grandAnimalId === op.reserveAnimalId) {
		throw new OpError('Grand and reserve champion must be different animals.');
	}
	const picked = [op.grandAnimalId, op.reserveAnimalId].filter((x): x is number => x !== null);
	if (picked.length) {
		const rows = await tx
			.select({ id: animals.id })
			.from(animals)
			.where(
				and(
					inArray(animals.id, picked),
					eq(animals.speciesId, op.speciesId),
					eq(animals.fairId, fairId)
				)
			);
		if (rows.length !== picked.length)
			throw new OpError('Champion must be an animal of this species.');
	}
	await tx
		.update(animals)
		.set({ champion: null, updatedAt: new Date() })
		.where(and(eq(animals.speciesId, op.speciesId), eq(animals.fairId, fairId)));
	if (op.grandAnimalId) {
		await tx.update(animals).set({ champion: 'grand' }).where(eq(animals.id, op.grandAnimalId));
	}
	if (op.reserveAnimalId) {
		await tx.update(animals).set({ champion: 'reserve' }).where(eq(animals.id, op.reserveAnimalId));
	}
	return 'applied' as const;
}

/**
 * Apply a batch of offline operations in order. Each op runs in its own transaction and is
 * recorded by id, so a batch interrupted half-way can simply be sent again.
 */
export async function applySyncOps(
	fairId: number,
	ops: SyncOp[],
	user: SessionUser
): Promise<SyncOpResult[]> {
	const results: SyncOpResult[] = [];
	let touchedBoard = false;

	for (const op of ops) {
		if (!can(user.role, areaFor[op.kind])) {
			results.push({ opId: op.opId, ok: false, error: 'Your account cannot record this.' });
			continue;
		}
		try {
			const result = await db.transaction(async (tx) => {
				const inserted = await tx
					.insert(syncOps)
					.values({ opId: op.opId, kind: op.kind, userId: user.id })
					.onConflictDoNothing()
					.returning({ opId: syncOps.opId });
				if (inserted.length === 0) {
					const [prior] = await tx.select().from(syncOps).where(eq(syncOps.opId, op.opId));
					const previous = (prior?.result as SyncOpResult | null) ?? { opId: op.opId, ok: true };
					return { ...previous, outcome: 'duplicate' } satisfies SyncOpResult;
				}
				let res: SyncOpResult;
				if (op.kind === 'weigh') {
					res = {
						opId: op.opId,
						ok: true,
						outcome: 'applied',
						weigh: await applyWeigh(tx, fairId, op, user)
					};
				} else if (op.kind === 'place') {
					res = { opId: op.opId, ok: true, outcome: await applyPlace(tx, fairId, op) };
				} else {
					res = { opId: op.opId, ok: true, outcome: await applyChampion(tx, fairId, op) };
				}
				await tx.update(syncOps).set({ result: res }).where(eq(syncOps.opId, op.opId));
				return res;
			});
			if (op.kind !== 'weigh') touchedBoard = true;
			results.push(result);
		} catch (err) {
			// Validation problems are final; unexpected failures stay queued on the device for retry.
			const final = err instanceof OpError;
			if (!final) console.error('[fairbarn] sync op failed', op, err);
			results.push({
				opId: op.opId,
				ok: false,
				retry: !final,
				error: final ? err.message : 'The server could not save this yet. It will retry.'
			});
		}
	}
	if (touchedBoard) await publishBoard(fairId);
	return results;
}
