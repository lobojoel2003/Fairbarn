import { TEMPLATE_HEADERS } from '#lib/domain/entries-import.ts';
import { requireUser } from '#lib/server/auth.ts';
import { csvResponse } from '#lib/server/csv-response.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = (event) => {
	requireUser(event, 'entries');
	return csvResponse(
		[
			TEMPLATE_HEADERS,
			[
				'101',
				'Avery',
				'Hughes',
				'Prairie Hustlers 4-H',
				'4-H',
				'14',
				'Dana Hughes',
				'555-0101',
				'hughes@example.com',
				'12 County Rd',
				'Cedar Falls',
				'IA',
				'50613',
				'Market Swine',
				'S-1042',
				'Hampshire',
				'',
				'Black with white belt'
			]
		],
		'fairbarn-entries-template.csv'
	);
};
