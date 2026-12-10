import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { DATABASE_URL, MIGRATE_ON_START } from '$app/env/private';
import { building } from '$app/env';
import {
	SESSION_COOKIE,
	clearSessionCookie,
	purgeExpiredSessions,
	setSessionCookie,
	validateSession
} from '#lib/server/auth.ts';
import { runMigrations } from '#lib/server/db/client.ts';
import { client } from '#lib/server/db/index.ts';

export const init: ServerInit = async () => {
	if (building) return;
	if (MIGRATE_ON_START) {
		await runMigrations(DATABASE_URL);
	}
	purgeExpiredSessions().catch(() => {});
	// adapter-node stops accepting requests on SIGINT/SIGTERM, then emits this event. Closing the
	// database pool (and the LISTEN connection for the sale board) lets the process exit cleanly.
	process.once('sveltekit:shutdown', () => {
		void client.end({ timeout: 5 });
	});
	console.log(`[fairbarn] v${__APP_VERSION__} build ${__BUILD_NUMBER__} (${__GIT_SHA__}) ready`);
};

/** Pages a fair may embed on its own website (sale board, catalog, add-on form). */
const EMBEDDABLE = /^\/(board|catalog|addon)(\/|$)/;

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.sessionId = null;

	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const session = await validateSession(token);
		if (session) {
			event.locals.user = session.user;
			event.locals.sessionId = session.sessionId;
			setSessionCookie(event.cookies, event.url, token, session.expiresAt);
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	const response = await resolve(event);

	const headers = response.headers;
	headers.set('x-content-type-options', 'nosniff');
	headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	headers.set('permissions-policy', 'camera=(self), microphone=(), geolocation=()');
	if (!EMBEDDABLE.test(event.url.pathname)) {
		headers.set('x-frame-options', 'DENY');
	}
	return response;
};

export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind === 'unknown') {
		console.error(`[fairbarn] ${event.request.method} ${event.url.pathname}`, error);
		return { message: 'Something went wrong on our end. Please try again.' };
	}
};
