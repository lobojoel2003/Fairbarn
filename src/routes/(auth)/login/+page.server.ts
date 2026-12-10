import { fail, redirect } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { homeFor } from '#lib/domain/permissions.ts';
import {
	createSession,
	loginThrottle,
	setSessionCookie,
	verifyPassword
} from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { users } from '#lib/server/db/schema.ts';
import { secret, text } from '#lib/server/forms.ts';
import { userCount } from '#lib/server/setup.ts';
import type { Actions, PageServerLoad } from './$types';

const safeNext = (next: string | null) =>
	next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : null;

export const load: PageServerLoad = async ({ locals, url }) => {
	if ((await userCount()) === 0) redirect(303, '/setup');
	if (locals.user)
		redirect(303, safeNext(url.searchParams.get('next')) ?? homeFor(locals.user.role));
	return { next: safeNext(url.searchParams.get('next')) };
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const fd = await request.formData();
		const email = text(fd, 'email').toLowerCase();
		const password = secret(fd, 'password');
		const next = safeNext(text(fd, 'next'));

		const throttle = loginThrottle(`${getClientAddress()}|${email}`);
		if (throttle.blocked) {
			return fail(429, { email, error: 'Too many attempts. Wait 15 minutes and try again.' });
		}
		const [user] = await db
			.select()
			.from(users)
			.where(eq(sql`lower(${users.email})`, email));
		// Always run the hash so timing does not reveal which emails exist.
		const ok = await verifyPassword(
			password,
			user?.passwordHash ?? 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAA'
		);
		if (!user || !ok || !user.active) {
			throttle.fail();
			return fail(400, { email, error: 'That email and password do not match an active account.' });
		}
		throttle.reset();
		const session = await createSession(user.id, request.headers.get('user-agent'));
		setSessionCookie(cookies, url, session.token, session.expiresAt);
		redirect(303, next ?? homeFor(user.role));
	}
};
