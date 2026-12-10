import { redirect } from '@sveltejs/kit';
import { getActiveFair } from '#lib/server/fair.ts';
import { userCount } from '#lib/server/setup.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	if (!(await getActiveFair()) && (await userCount()) === 0) redirect(303, '/setup');
	return {};
};
