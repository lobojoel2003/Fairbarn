import { requireUser } from '#lib/server/auth.ts';
import { lettersFrom, loadLedger } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import { pdfResponse } from '#lib/server/pdf/common.ts';
import { lettersPdf } from '#lib/server/pdf/documents.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const exhibitorId = Number(event.url.searchParams.get('exhibitor')) || undefined;
	const letters = lettersFrom(await loadLedger(fair.id, { exhibitorId }));
	const name =
		exhibitorId && letters[0]
			? `thank-you-${letters[0].exhibitor.lastName}.pdf`
			: `${fair.year}-thank-you-letters.pdf`;
	return pdfResponse(await lettersPdf(fair, letters), name, event.url.searchParams.has('download'));
};
