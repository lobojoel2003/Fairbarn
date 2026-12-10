import { requireUser } from '#lib/server/auth.ts';
import type { PageServerLoad } from './$types';

// Data loads in the browser (and from IndexedDB when the ring has no signal).
export const load: PageServerLoad = (event) => {
	requireUser(event, 'ring');
	return {};
};
