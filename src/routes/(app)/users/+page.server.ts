import { fail } from '@sveltejs/kit';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { ROLES, type Role } from '#lib/domain/permissions.ts';
import {
	hashPassword,
	invalidateUserSessions,
	passwordProblem,
	requireUser
} from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { users } from '#lib/server/db/schema.ts';
import { emailPattern, int, isUniqueViolation, text, secret } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

const roleOf = (v: string): Role | null => ROLES.find((r) => r === v) ?? null;

async function otherActiveAdmins(exceptId: number) {
	const [row] = await db
		.select({ n: sql<number>`cast(count(*) as integer)` })
		.from(users)
		.where(and(eq(users.role, 'admin'), eq(users.active, true), ne(users.id, exceptId)));
	return row?.n ?? 0;
}

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'admin');
	const rows = await db
		.select({
			id: users.id,
			name: users.name,
			email: users.email,
			role: users.role,
			active: users.active,
			lastLoginAt: users.lastLoginAt
		})
		.from(users)
		.orderBy(asc(users.name));
	return { users: rows };
};

export const actions: Actions = {
	create: async (event) => {
		requireUser(event, 'admin');
		const fd = await event.request.formData();
		const name = text(fd, 'name');
		const email = text(fd, 'email').toLowerCase();
		const role = roleOf(text(fd, 'role'));
		const password = secret(fd, 'password');
		if (!name || !emailPattern.test(email) || !role)
			return fail(400, { error: 'Name, a valid email and a role are required.' });
		const problem = passwordProblem(password);
		if (problem) return fail(400, { error: problem });
		try {
			await db
				.insert(users)
				.values({ name, email, role, passwordHash: await hashPassword(password) });
		} catch (err) {
			if (isUniqueViolation(err)) return fail(400, { error: `${email} already has an account.` });
			throw err;
		}
		return { message: `${name} can now sign in.` };
	},

	update: async (event) => {
		const me = requireUser(event, 'admin');
		const fd = await event.request.formData();
		const id = int(fd, 'id');
		const role = roleOf(text(fd, 'role'));
		const active = text(fd, 'active') === 'true';
		if (!id || !role) return fail(400, { error: 'Bad request.' });
		if ((role !== 'admin' || !active) && (await otherActiveAdmins(id)) === 0) {
			return fail(400, { error: 'Keep at least one active administrator.' });
		}
		if (id === me.id && !active) return fail(400, { error: 'You cannot deactivate yourself.' });
		await db.update(users).set({ role, active }).where(eq(users.id, id));
		if (!active) await invalidateUserSessions(id);
		return { message: 'User updated.' };
	},

	password: async (event) => {
		requireUser(event, 'admin');
		const fd = await event.request.formData();
		const id = int(fd, 'id');
		const password = secret(fd, 'password');
		if (!id) return fail(400, { error: 'Bad request.' });
		const problem = passwordProblem(password);
		if (problem) return fail(400, { error: problem });
		await db
			.update(users)
			.set({ passwordHash: await hashPassword(password) })
			.where(eq(users.id, id));
		await invalidateUserSessions(id);
		return { message: 'Password changed. That user has been signed out everywhere.' };
	}
};
