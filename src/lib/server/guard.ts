import { error, type RequestEvent } from '@sveltejs/kit';
import { can, type Area } from '#lib/domain/permissions.ts';
import { requireUser, type SessionUser } from './auth';

/** Signed in with access to at least one of the areas. */
export function requireAny(
	event: Pick<RequestEvent, 'locals' | 'url'>,
	areas: Area[]
): SessionUser {
	const user = requireUser(event);
	if (!areas.some((a) => can(user.role, a)))
		error(403, 'Your account does not have access to this.');
	return user;
}
