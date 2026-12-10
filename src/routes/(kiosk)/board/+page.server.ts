import { error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { loadBoardSnapshot } from '#lib/server/board.ts';
import { getActiveFair } from '#lib/server/fair.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const fair = await getActiveFair();
	if (!fair) error(404, 'Fairbarn has not been set up yet.');
	const addonUrl = `${url.origin}/addon`;
	const qr = await QRCode.toString(addonUrl, {
		type: 'svg',
		margin: 0,
		errorCorrectionLevel: 'M',
		color: { dark: '#1c1917', light: '#ffffff' }
	});
	return {
		snapshot: await loadBoardSnapshot(fair.id),
		qr,
		addonUrl: addonUrl.replace(/^https?:\/\//, '')
	};
};
