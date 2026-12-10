import { sql } from 'drizzle-orm';
import { DEFAULT_SPECIES } from '#lib/domain/defaults.ts';
import { DEFAULT_LETTER_TEMPLATE } from '#lib/domain/letters.ts';
import { db } from './db';
import { classes, fairs, species, users } from './db/schema';

export async function userCount(): Promise<number> {
	const [row] = await db.select({ n: sql<number>`cast(count(*) as integer)` }).from(users);
	return row?.n ?? 0;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function seedDefaultSpecies(tx: Tx, fairId: number) {
	let order = 1;
	for (const sp of DEFAULT_SPECIES) {
		const [row] = await tx
			.insert(species)
			.values({
				fairId,
				name: sp.name,
				priceBasis: sp.priceBasis,
				weightStep: sp.weightStep,
				sortOrder: order++
			})
			.returning();
		await tx
			.insert(classes)
			.values(sp.classes.map((c, i) => ({ fairId, speciesId: row.id, sortOrder: i + 1, ...c })));
	}
}

export async function createFair(
	tx: Tx,
	input: { name: string; year: number; location: string | null; saleDate: string | null }
) {
	await tx.update(fairs).set({ isActive: false });
	const [fair] = await tx
		.insert(fairs)
		.values({ ...input, isActive: true, letterTemplate: DEFAULT_LETTER_TEMPLATE })
		.returning();
	return fair;
}
