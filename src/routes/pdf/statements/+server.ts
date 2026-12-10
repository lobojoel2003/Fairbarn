import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth.ts';
import { loadLedger, statementsFrom } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import { pdfResponse } from '#lib/server/pdf/common.ts';
import { statementsPdf } from '#lib/server/pdf/documents.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const exhibitorId = Number(event.url.searchParams.get('exhibitor')) || undefined;
	const statements = statementsFrom(await loadLedger(fair.id, { exhibitorId }));
	if (exhibitorId && !statements.length) error(404, 'This exhibitor has no statement yet.');
	const name = exhibitorId
		? `statement-${statements[0].exhibitor.number}-${statements[0].exhibitor.lastName}.pdf`
		: `${fair.year}-statements.pdf`;
	return pdfResponse(
		await statementsPdf(fair, statements),
		name,
		event.url.searchParams.has('download')
	);
};
