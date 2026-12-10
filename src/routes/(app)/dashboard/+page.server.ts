import { requireUser } from '#lib/server/auth.ts';
import { requireFair } from '#lib/server/fair.ts';
import { fairStats, recentActivity } from '#lib/server/stats.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'entries');
	const fair = await requireFair();
	const [stats, activity] = await Promise.all([fairStats(fair.id), recentActivity(fair.id)]);
	return { stats, activity, welcome: event.url.searchParams.has('welcome') };
};
