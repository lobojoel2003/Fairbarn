import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from './db';
import { addons, buyers, payments, type Buyer } from './db/schema';
import { publishBoard } from './events';
import { audit } from './fair';

/**
 * Find a contributor by email (case-insensitive) among add-on-only donors, or create one.
 * Bidders are never matched automatically: a grandparent typing the same email as a
 * business bidder should not land on that business's invoice.
 */
export async function findOrCreateContributor(
	fairId: number,
	input: {
		name: string;
		email: string | null;
		phone: string | null;
		address?: string | null;
		city?: string | null;
		state?: string | null;
		zip?: string | null;
	}
): Promise<Buyer> {
	if (input.email) {
		const [existing] = await db
			.select()
			.from(buyers)
			.where(
				and(
					eq(buyers.fairId, fairId),
					isNull(buyers.bidderNumber),
					sql`lower(${buyers.email}) = lower(${input.email})`,
					sql`lower(${buyers.name}) = lower(${input.name})`
				)
			)
			.limit(1);
		if (existing) return existing;
	}
	const [created] = await db
		.insert(buyers)
		.values({
			fairId,
			name: input.name,
			email: input.email,
			phone: input.phone,
			address: input.address ?? null,
			city: input.city ?? null,
			state: input.state ?? null,
			zip: input.zip ?? null
		})
		.returning();
	return created;
}

/** Mark an add-on confirmed. With a Stripe session it also records the card payment, once. */
export async function confirmAddon(
	addonId: number,
	options: { userId: number | null; stripeSessionId?: string; paymentRef?: string }
) {
	const confirmed = await db.transaction(async (tx) => {
		const [addon] = await tx.select().from(addons).where(eq(addons.id, addonId)).for('update');
		if (!addon || addon.status === 'confirmed') return null;
		if (addon.status === 'void') return null;
		await tx
			.update(addons)
			.set({ status: 'confirmed', confirmedAt: new Date() })
			.where(eq(addons.id, addonId));
		if (options.stripeSessionId) {
			await tx.insert(payments).values({
				fairId: addon.fairId,
				buyerId: addon.buyerId,
				amountCents: addon.amountCents,
				method: 'stripe',
				reference: options.paymentRef ?? options.stripeSessionId
			});
		}
		return addon;
	});
	if (confirmed) {
		await audit({
			fairId: confirmed.fairId,
			userId: options.userId,
			action: 'addon.confirmed',
			entity: 'addon',
			entityId: confirmed.id,
			detail: { amountCents: confirmed.amountCents, stripe: Boolean(options.stripeSessionId) }
		});
		await publishBoard(confirmed.fairId);
	}
	return confirmed;
}

export async function voidAddon(fairId: number, addonId: number, userId: number | null) {
	const [row] = await db
		.update(addons)
		.set({ status: 'void' })
		.where(
			and(
				eq(addons.id, addonId),
				eq(addons.fairId, fairId),
				or(eq(addons.status, 'pending'), eq(addons.status, 'confirmed'))
			)
		)
		.returning();
	if (row) {
		await audit({
			fairId,
			userId,
			action: 'addon.void',
			entity: 'addon',
			entityId: addonId,
			detail: { amountCents: row.amountCents }
		});
		await publishBoard(fairId);
	}
	return row ?? null;
}
