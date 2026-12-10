import { publicCatalog } from '#lib/server/catalog.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ setHeaders }) => {
	const fair = await requireFair();
	setHeaders({ 'cache-control': 'public, max-age=15' });
	return { lots: await publicCatalog(fair.id) };
};
