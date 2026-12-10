import { fail } from '@sveltejs/kit';
import { exclusionLabels } from '#lib/domain/sale-order.ts';
import { moveItem } from '#lib/domain/sale-order.ts';
import { requireUser } from '#lib/server/auth.ts';
import { loadLedger } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import { int, text } from '#lib/server/forms.ts';
import { generateSaleOrder, reorderLots, SaleError } from '#lib/server/sale.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const ledger = await loadLedger(fair.id);
	return {
		maxLots: fair.maxLotsPerExhibitor,
		lots: ledger.lots.map((l) => ({
			id: l.id,
			lotNumber: l.lotNumber,
			status: l.status,
			exhibitor: `${l.exhibitor.firstName} ${l.exhibitor.lastName}`,
			club: l.exhibitor.club,
			species: l.species,
			className: l.className,
			placing: l.animal.placing,
			champion: l.animal.champion,
			weight: l.animal.weight,
			earTag: l.animal.earTag
		}))
	};
};

export const actions: Actions = {
	generate: async (event) => {
		const user = requireUser(event, 'money');
		const fair = await requireFair();
		const result = await generateSaleOrder(fair.id, user.id);
		const reasons = new Map<string, number>();
		for (const e of result.excluded)
			reasons.set(exclusionLabels[e.reason], (reasons.get(exclusionLabels[e.reason]) ?? 0) + 1);
		return {
			message: `Sale order built: ${result.created} lots${result.kept ? ` after ${result.kept} already through the ring` : ''}.`,
			excluded: [...reasons.entries()].map(([reason, count]) => ({ reason, count }))
		};
	},

	move: async (event) => {
		requireUser(event, 'money');
		const fair = await requireFair();
		const fd = await event.request.formData();
		const lotId = int(fd, 'lotId');
		const dir = text(fd, 'dir');
		const ledger = await loadLedger(fair.id);
		const pending = ledger.lots.filter((l) => l.status === 'pending').map((l) => l.id);
		const from = pending.indexOf(lotId ?? -1);
		if (from < 0) return fail(400, { error: 'Only lots that have not sold can move.' });
		const to =
			dir === 'up' ? from - 1 : dir === 'down' ? from + 1 : dir === 'top' ? 0 : pending.length - 1;
		try {
			await reorderLots(fair.id, moveItem(pending, from, to));
		} catch (err) {
			if (err instanceof SaleError) return fail(409, { error: err.message });
			throw err;
		}
		return {};
	}
};
