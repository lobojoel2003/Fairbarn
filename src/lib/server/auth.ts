import { error, redirect, type Cookies, type RequestEvent } from '@sveltejs/kit';
import { and, eq, gt, lt } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { can, type Area, type Role } from '#lib/domain/permissions.ts';
import { db } from './db';
import { sessions, users } from './db/schema';

export { hashPassword, passwordProblem, verifyPassword } from './password';

export const SESSION_COOKIE = 'fairbarn_session';
const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export interface SessionUser {
	id: number;
	email: string;
	name: string;
	role: Role;
}

/* ------------------------------------------------------------------ sessions */

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: number, userAgent: string | null) {
	const token = randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
	await db.insert(sessions).values({
		id: hashToken(token),
		userId,
		expiresAt,
		userAgent: userAgent?.slice(0, 300) ?? null
	});
	await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
	return { token, expiresAt };
}

/** Look up a session token; extends sessions that are past the halfway point. */
export async function validateSession(token: string) {
	const id = hashToken(token);
	const [row] = await db
		.select({
			expiresAt: sessions.expiresAt,
			user: {
				id: users.id,
				email: users.email,
				name: users.name,
				role: users.role,
				active: users.active
			}
		})
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())));

	if (!row || !row.user.active) return null;

	let expiresAt = row.expiresAt;
	if (expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY) {
		expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
		await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, id));
	}
	const { active: _active, ...user } = row.user;
	return { sessionId: id, user: user satisfies SessionUser, expiresAt };
}

export async function invalidateSession(sessionId: string) {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function invalidateUserSessions(userId: number) {
	await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function purgeExpiredSessions() {
	await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export function setSessionCookie(cookies: Cookies, url: URL, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		expires: expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

/* ------------------------------------------------------------------ guards */

/** Require a signed-in user (and optionally an area). Redirects to sign-in, or 403s. */
export function requireUser(event: Pick<RequestEvent, 'locals' | 'url'>, area?: Area): SessionUser {
	const user = event.locals.user;
	if (!user) {
		const next = event.url.pathname + event.url.search;
		redirect(303, `/login?next=${encodeURIComponent(next)}`);
	}
	if (area && !can(user.role, area)) {
		error(403, 'Your account does not have access to this part of Fairbarn.');
	}
	return user;
}

/** Like requireUser, but for JSON endpoints: 401 instead of a redirect. */
export function requireApiUser(event: Pick<RequestEvent, 'locals'>, area?: Area): SessionUser {
	const user = event.locals.user;
	if (!user) error(401, 'Sign in required.');
	if (area && !can(user.role, area)) error(403, 'Not allowed.');
	return user;
}

/* ------------------------------------------------------------------ throttling */

const attempts = new Map<string, { count: number; first: number }>();
const WINDOW = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

/** In-memory brute-force brake for sign-in, keyed by address and email. */
export function loginThrottle(key: string) {
	const now = Date.now();
	const entry = attempts.get(key);
	if (entry && now - entry.first > WINDOW) attempts.delete(key);
	const current = attempts.get(key);
	return {
		blocked: (current?.count ?? 0) >= MAX_ATTEMPTS,
		fail() {
			const e = attempts.get(key) ?? { count: 0, first: now };
			e.count++;
			attempts.set(key, e);
			if (attempts.size > 10_000) attempts.delete(attempts.keys().next().value!);
		},
		reset() {
			attempts.delete(key);
		}
	};
}
