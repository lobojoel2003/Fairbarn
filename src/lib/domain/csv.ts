/**
 * Small RFC 4180 CSV reader and writer. Handles quoted fields, embedded commas, quotes and
 * newlines, CRLF line endings and a UTF-8 byte-order mark.
 */

export function parseCsv(text: string): string[][] {
	const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
	const rows: string[][] = [];
	let row: string[] = [];
	let field = '';
	let quoted = false;
	let i = 0;

	while (i < input.length) {
		const ch = input[i];
		if (quoted) {
			if (ch === '"') {
				if (input[i + 1] === '"') {
					field += '"';
					i += 2;
					continue;
				}
				quoted = false;
				i++;
				continue;
			}
			field += ch;
			i++;
			continue;
		}
		if (ch === '"' && field === '') {
			quoted = true;
			i++;
		} else if (ch === ',') {
			row.push(field);
			field = '';
			i++;
		} else if (ch === '\r' || ch === '\n') {
			row.push(field);
			rows.push(row);
			row = [];
			field = '';
			i += ch === '\r' && input[i + 1] === '\n' ? 2 : 1;
		} else {
			field += ch;
			i++;
		}
	}
	if (field !== '' || row.length > 0) {
		row.push(field);
		rows.push(row);
	}
	return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

/**
 * Parse CSV with a header row into objects keyed by normalized header
 * ("Ear Tag" -> "ear_tag").
 */
export function parseCsvObjects(text: string): {
	headers: string[];
	rows: Record<string, string>[];
} {
	const [header, ...body] = parseCsv(text);
	if (!header) return { headers: [], rows: [] };
	const headers = header.map(normalizeHeader);
	const rows = body.map((cells) => {
		const obj: Record<string, string> = {};
		headers.forEach((h, idx) => {
			if (h) obj[h] = (cells[idx] ?? '').trim();
		});
		return obj;
	});
	return { headers, rows };
}

export function normalizeHeader(h: string): string {
	return h
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
}

/**
 * Quote one cell. Text that a spreadsheet would run as a formula is prefixed with an
 * apostrophe so an exported file cannot execute anything when opened.
 */
export function csvCell(value: unknown): string {
	if (value === null || value === undefined) return '';
	let s: string;
	if (typeof value === 'string') s = value;
	else if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint')
		s = String(value);
	else if (value instanceof Date) s = value.toISOString();
	else s = JSON.stringify(value);
	if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
	return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: readonly (readonly unknown[])[]): string {
	return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
