import { requireUser } from '#lib/server/auth.ts';
import { loadLedger, statementsFrom } from '#lib/server/books.ts';
import { csvResponse, dollars } from '#lib/server/csv-response.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const rows: unknown[][] = [
		[
			'exhibitor_number',
			'last_name',
			'first_name',
			'club',
			'guardian',
			'address',
			'city',
			'state',
			'zip',
			'lots',
			'sale',
			'addons',
			'commission',
			'net_check',
			'check_number'
		]
	];
	for (const s of statementsFrom(await loadLedger(fair.id))) {
		const e = s.exhibitor;
		rows.push([
			e.number,
			e.lastName,
			e.firstName,
			e.club ?? '',
			e.guardian ?? '',
			e.address ?? '',
			e.city ?? '',
			e.state ?? '',
			e.zip ?? '',
			s.lots.map((l) => l.lotNumber).join(' '),
			dollars(s.totals.saleCents),
			dollars(s.totals.addonsCents),
			dollars(s.totals.commissionCents),
			dollars(s.totals.netCents),
			e.checkNumber ?? ''
		]);
	}
	return csvResponse(rows, `${fair.year}-exhibitor-statements.csv`);
};
