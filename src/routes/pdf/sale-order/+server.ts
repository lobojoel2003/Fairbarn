import { loadLedger } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import { requireAny } from '#lib/server/guard.ts';
import { pdfResponse } from '#lib/server/pdf/common.ts';
import { saleOrderPdf } from '#lib/server/pdf/documents.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireAny(event, ['sale', 'money']);
	const fair = await requireFair();
	const ledger = await loadLedger(fair.id);
	return pdfResponse(
		await saleOrderPdf(fair, ledger.lots),
		`${fair.year}-sale-order.pdf`,
		event.url.searchParams.has('download')
	);
};
