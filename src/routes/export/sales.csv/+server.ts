import { requireUser } from '#lib/server/auth.ts';
import { loadLedger } from '#lib/server/books.ts';
import { csvResponse, dollars } from '#lib/server/csv-response.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const ledger = await loadLedger(fair.id);
	const rows: unknown[][] = [
		[
			'lot',
			'status',
			'exhibitor_number',
			'exhibitor',
			'club',
			'species',
			'class',
			'ear_tag',
			'placing',
			'champion',
			'weight_lb',
			'price_basis',
			'bid',
			'gross',
			'buyers',
			'addons_total',
			'addons_count'
		]
	];
	for (const l of ledger.lots) {
		rows.push([
			l.lotNumber,
			l.status,
			l.exhibitor.number,
			`${l.exhibitor.firstName} ${l.exhibitor.lastName}`,
			l.exhibitor.club ?? '',
			l.species,
			l.className ?? '',
			l.animal.earTag,
			l.animal.placing ?? '',
			l.animal.champion ?? '',
			l.saleWeight ?? l.animal.weight ?? '',
			l.priceBasis,
			dollars(l.bidCents),
			dollars(l.grossCents),
			l.buyers.map((b) => b.buyer.company || b.buyer.name).join('; '),
			dollars(l.addons.reduce((a, x) => a + x.amountCents, 0)),
			l.addons.length
		]);
	}
	return csvResponse(rows, `${fair.year}-sale-results.csv`);
};
