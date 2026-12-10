import { error } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { db } from './db';
import { auditLog, fairs, type Fair } from './db/schema';

/** The fair year currently being run. Null only before first-run setup. */
export async function getActiveFair(): Promise<Fair | null> {
	const [active] = await db.select().from(fairs).where(eq(fairs.isActive, true)).limit(1);
	if (active) return active;
	const [latest] = await db.select().from(fairs).orderBy(desc(fairs.year), desc(fairs.id)).limit(1);
	return latest ?? null;
}

export async function requireFair(): Promise<Fair> {
	const fair = await getActiveFair();
	if (!fair) error(503, 'Fairbarn has not been set up yet.');
	return fair;
}

export async function audit(entry: {
	fairId: number | null;
	userId: number | null;
	action: string;
	entity: string;
	entityId?: number | null;
	detail?: Record<string, unknown>;
}) {
	await db.insert(auditLog).values({
		fairId: entry.fairId,
		userId: entry.userId,
		action: entry.action,
		entity: entry.entity,
		entityId: entry.entityId ?? null,
		detail: entry.detail ?? null
	});
}
