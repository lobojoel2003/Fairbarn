import { toCsv } from '#lib/domain/csv.ts';

export function csvResponse(rows: unknown[][], filename: string): Response {
	return new Response('﻿' + toCsv(rows), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${filename.replace(/[^\w.-]+/g, '-')}"`,
			'cache-control': 'private, no-store'
		}
	});
}

export const dollars = (cents: number | null | undefined) =>
	cents === null || cents === undefined ? '' : (cents / 100).toFixed(2);
