import { publicCatalog } from '#lib/server/catalog.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const fair = await requireFair();
	return { lots: (await publicCatalog(fair.id)).filter((l) => l.status !== 'no_sale') };
};
