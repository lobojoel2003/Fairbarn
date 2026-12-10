import { fail, redirect } from '@sveltejs/kit';
import {
	createSession,
	hashPassword,
	passwordProblem,
	setSessionCookie
} from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { users } from '#lib/server/db/schema.ts';
import { bool, emailPattern, int, optText, text, secret } from '#lib/server/forms.ts';
import { createFair, seedDefaultSpecies, userCount } from '#lib/server/setup.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	if ((await userCount()) > 0) redirect(303, '/login');
	return { year: new Date().getFullYear() };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		if ((await userCount()) > 0) redirect(303, '/login');
		const fd = await request.formData();
		const values = {
			fairName: text(fd, 'fairName'),
			year: int(fd, 'year'),
			location: optText(fd, 'location'),
			saleDate: optText(fd, 'saleDate'),
			name: text(fd, 'name'),
			email: text(fd, 'email').toLowerCase(),
			defaults: bool(fd, 'defaults')
		};
		const password = secret(fd, 'password');
		const echo = { ...values, year: values.year ?? undefined };

		if (!values.fairName) return fail(400, { ...echo, error: 'Give your fair a name.' });
		if (!values.year || values.year < 2000 || values.year > 2100)
			return fail(400, { ...echo, error: 'Enter the fair year.' });
		if (values.saleDate && !/^\d{4}-\d{2}-\d{2}$/.test(values.saleDate))
			return fail(400, { ...echo, error: 'Sale date is not a date.' });
		if (!values.name) return fail(400, { ...echo, error: 'Enter your name.' });
		if (!emailPattern.test(values.email))
			return fail(400, { ...echo, error: 'Enter a valid email address.' });
		const problem = passwordProblem(password);
		if (problem) return fail(400, { ...echo, error: problem });

		const passwordHash = await hashPassword(password);
		const user = await db.transaction(async (tx) => {
			const fair = await createFair(tx, {
				name: values.fairName,
				year: values.year!,
				location: values.location,
				saleDate: values.saleDate
			});
			if (values.defaults) await seedDefaultSpecies(tx, fair.id);
			const [u] = await tx
				.insert(users)
				.values({ email: values.email, name: values.name, role: 'admin', passwordHash })
				.returning();
			return u;
		});
		const session = await createSession(user.id, request.headers.get('user-agent'));
		setSessionCookie(cookies, url, session.token, session.expiresAt);
		redirect(303, '/dashboard?welcome=1');
	}
};
