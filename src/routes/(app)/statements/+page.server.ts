import { fail } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { requireUser } from '#lib/server/auth.ts';
import { loadLedger, statementsFrom } from '#lib/server/books.ts';
import { db } from '#lib/server/db/index.ts';
import { exhibitors } from '#lib/server/db/schema.ts';
import { audit, requireFair } from '#lib/server/fair.ts';
import { int, optText } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const statements = statementsFrom(await loadLedger(fair.id));
	return {
		rates: { sale: fair.commissionBps, addons: fair.addonCommissionBps },
		rows: statements.map((s) => ({
			exhibitorId: s.exhibitor.id,
			number: s.exhibitor.number,
			name: `${s.exhibitor.lastName}, ${s.exhibitor.firstName}`,
			club: s.exhibitor.club,
			lots: s.lots.map((l) => l.lotNumber),
			checkNumber: s.exhibitor.checkNumber,
			totals: {
				sale: s.totals.saleCents,
				addons: s.totals.addonsCents,
				commission: s.totals.commissionCents,
				net: s.totals.netCents
			}
		}))
	};
};

export const actions: Actions = {
	check: async (event) => {
		const user = requireUser(event, 'money');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const id = int(fd, 'exhibitorId');
		const checkNumber = optText(fd, 'checkNumber', 30);
		if (!id) return fail(400, { error: 'Bad request.' });
		await db
			.update(exhibitors)
			.set({ checkNumber, checkIssuedAt: checkNumber ? new Date() : null })
			.where(and(eq(exhibitors.id, id), eq(exhibitors.fairId, fair.id)));
		await audit({
			fairId: fair.id,
			userId: user.id,
			action: checkNumber ? 'check.issued' : 'check.cleared',
			entity: 'exhibitor',
			entityId: id,
			detail: { checkNumber }
		});
		return { message: checkNumber ? `Check #${checkNumber} recorded.` : 'Check number cleared.' };
	}
};
