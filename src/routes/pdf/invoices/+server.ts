import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth.ts';
import { invoicesFrom, loadLedger } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import { pdfResponse } from '#lib/server/pdf/common.ts';
import { invoicesPdf } from '#lib/server/pdf/documents.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const buyerId = Number(event.url.searchParams.get('buyer')) || null;
	let invoices = invoicesFrom(await loadLedger(fair.id)).filter(
		(i) => i.totals.status !== 'empty' || buyerId
	);
	if (buyerId) {
		invoices = invoices.filter((i) => i.buyer.id === buyerId);
		if (!invoices.length) error(404, 'This buyer has no invoice yet.');
	}
	const name = buyerId ? `invoice-${invoices[0].number}.pdf` : `${fair.year}-invoices.pdf`;
	return pdfResponse(
		await invoicesPdf(fair, invoices),
		name,
		event.url.searchParams.has('download')
	);
};
