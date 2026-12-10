import { getActiveFair } from '#lib/server/fair.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const fair = await getActiveFair();
	return {
		user: locals.user,
		fair: fair
			? {
					id: fair.id,
					name: fair.name,
					year: fair.year,
					addonsOpen: fair.addonsOpen,
					saleDate: fair.saleDate
				}
			: null,
		build: {
			version: __APP_VERSION__,
			number: __BUILD_NUMBER__,
			sha: __GIT_SHA__
		}
	};
};
