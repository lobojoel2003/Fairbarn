import { fail } from '@sveltejs/kit';
import { parseEntriesCsv } from '#lib/domain/entries-import.ts';
import { requireUser } from '#lib/server/auth.ts';
import { importEntries } from '#lib/server/entries.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { Actions, PageServerLoad } from './$types';

const MAX_BYTES = 2 * 1024 * 1024;

export const load: PageServerLoad = (event) => {
	requireUser(event, 'entries');
	return {};
};

async function readCsv(fd: FormData): Promise<string | null> {
	const file = fd.get('file');
	if (file instanceof File && file.size > 0) {
		if (file.size > MAX_BYTES) return null;
		return await file.text();
	}
	const pasted = fd.get('csv');
	return typeof pasted === 'string' && pasted.trim() ? pasted.slice(0, MAX_BYTES) : null;
}

export const actions: Actions = {
	preview: async (event) => {
		requireUser(event, 'entries');
		const csv = await readCsv(await event.request.formData());
		if (!csv) return fail(400, { error: 'Choose a CSV file (under 2 MB) or paste the rows.' });
		const { rows, problems } = parseEntriesCsv(csv);
		if (rows.length === 0 && problems.length === 0)
			return fail(400, { error: 'No rows found. Is the first line a header row?' });
		return { preview: { rows: rows.slice(0, 500), total: rows.length, problems }, csv };
	},

	import: async (event) => {
		const user = requireUser(event, 'entries');
		const fair = await requireFair();
		const csv = await readCsv(await event.request.formData());
		if (!csv) return fail(400, { error: 'Nothing to import.' });
		const { rows, problems } = parseEntriesCsv(csv);
		if (problems.length)
			return fail(400, { error: `Fix the ${problems.length} problem row(s) first.` });
		const result = await importEntries(fair.id, rows, user.id);
		return { imported: result };
	}
};
