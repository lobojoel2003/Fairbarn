import { requireUser } from '#lib/server/auth.ts';
import { invoicesFrom, loadLedger } from '#lib/server/books.ts';
import { csvResponse, dollars } from '#lib/server/csv-response.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const rows: unknown[][] = [
		[
			'invoice',
			'bidder_number',
			'name',
			'business',
			'email',
			'phone',
			'address',
			'city',
			'state',
			'zip',
			'lots',
			'purchases',
			'addons',
			'total',
			'paid',
			'balance',
			'status'
		]
	];
	for (const inv of invoicesFrom(await loadLedger(fair.id))) {
		const b = inv.buyer;
		rows.push([
			inv.number,
			b.bidderNumber ?? '',
			b.name,
			b.company ?? '',
			b.email ?? '',
			b.phone ?? '',
			b.address ?? '',
			b.city ?? '',
			b.state ?? '',
			b.zip ?? '',
			inv.purchases.map((p) => p.lot.lotNumber).join(' '),
			dollars(inv.totals.purchasesCents),
			dollars(inv.totals.addonsCents),
			dollars(inv.totals.totalCents),
			dollars(inv.totals.paidCents),
			dollars(inv.totals.balanceCents),
			inv.totals.status
		]);
	}
	return csvResponse(rows, `${fair.year}-buyer-invoices.csv`);
};
