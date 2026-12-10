import { requireUser } from '#lib/server/auth.ts';
import type { PageServerLoad } from './$types';

// The station loads its data in the browser (and from IndexedDB when offline).
export const load: PageServerLoad = (event) => {
	requireUser(event, 'scale');
	return {};
};
