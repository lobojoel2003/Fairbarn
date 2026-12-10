import { and, eq, sql } from 'drizzle-orm';
import { can } from '#lib/domain/permissions.ts';
import { requireUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { addons } from '#lib/server/db/schema.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const user = requireUser(event);
	const fair = await requireFair();
	let pendingAddons = 0;
	if (can(user.role, 'money')) {
		const [row] = await db
			.select({ n: sql<number>`cast(count(*) as integer)` })
			.from(addons)
			.where(and(eq(addons.fairId, fair.id), eq(addons.status, 'pending')));
		pendingAddons = row?.n ?? 0;
	}
	return { user, pendingAddons };
};
